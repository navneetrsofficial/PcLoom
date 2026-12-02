from decimal import Decimal
from datetime import timedelta
from types import SimpleNamespace
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from catalog.models import Product
from catalog.pricing import get_product_inr_price
from orders.models import Order, WebhookEvent
from orders.services.braintree_client import BraintreeGatewayError, BraintreeSignatureError

User = get_user_model()

VALID_SHIPPING = {
    "customer_name": "Test Builder",
    "email": "builder@example.com",
    "phone": "+91 9876543210",
    "address_line": "42 Silicon Street, Tech Park",
    "city": "Bengaluru",
    "state": "Karnataka",
    "postal_code": "560103",
}

SANDBOX_SETTINGS = dict(
    BRAINTREE_ENV="sandbox",
    BRAINTREE_MERCHANT_ID="sb_merchant_1234",
    BRAINTREE_PUBLIC_KEY="sb_public_1234",
    BRAINTREE_PRIVATE_KEY="sb_private_secret_1234",
    BRAINTREE_MERCHANT_ACCOUNT_ID="",
    BRAINTREE_CHARGE_CURRENCY="USD",
)


def _mock_tx(
    *,
    tx_id="bt_tx_001",
    order_id="",
    amount="389.99",
    currency="USD",
    tx_status="submitted_for_settlement",
    card_type="Visa",
    last4="1111",
    code="1000",
    text="Approved",
):
    return {
        "id": tx_id,
        "order_id": order_id,
        "amount": Decimal(str(amount)),
        "currency_iso_code": currency,
        "status": tx_status,
        "payment_instrument_type": "credit_card",
        "card_type": card_type,
        "card_last4": last4,
        "processor_response_code": code,
        "processor_response_text": text,
    }


class BraintreeCheckoutTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_catalog", verbosity=0)

    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            email="buyer@example.com", password="StrongPassword123!", name="Buyer One"
        )
        self.other_user = User.objects.create_user(
            email="other@example.com", password="StrongPassword123!", name="Other Buyer"
        )

    def test_client_token_requires_auth(self):
        res = self.client.get(reverse("orders:order-client-token"))
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    @override_settings(**{**SANDBOX_SETTINGS, "BRAINTREE_ENV": "production"})
    def test_production_env_strictly_blocked(self):
        self.client.force_authenticate(user=self.user)
        res = self.client.get(reverse("orders:order-client-token"))
        self.assertEqual(res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertIn("sandbox", res.data["error"].lower())

    @override_settings(**SANDBOX_SETTINGS)
    @patch("orders.views.generate_braintree_client_token", return_value="sandbox_token_abc")
    def test_client_token_returns_sandbox_token(self, mock_gen):
        self.client.force_authenticate(user=self.user)
        res = self.client.get(reverse("orders:order-client-token"))
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["client_token"], "sandbox_token_abc")
        self.assertEqual(res.data["charge_currency"], "USD")
        self.assertTrue(res.data["is_sandbox"])
        mock_gen.assert_called_once()

    def test_checkout_requires_authentication(self):
        res = self.client.post(
            reverse("orders:order-checkout"),
            {**VALID_SHIPPING, "items": [{"product_id": "cpu-06", "quantity": 1}]},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    @override_settings(**SANDBOX_SETTINGS)
    @patch("orders.views.generate_braintree_client_token", return_value="tok_checkout_1")
    def test_checkout_computes_authoritative_inr_and_usd_totals(self, mock_gen):
        self.client.force_authenticate(user=self.user)
        cpu = Product.objects.get(id="cpu-06")  # $389.99
        ram = Product.objects.get(id="ram-08")  # $104.99
        expected_inr = get_product_inr_price(cpu) + (get_product_inr_price(ram) * 2)
        expected_usd = (cpu.price + (ram.price * 2)).quantize(Decimal("0.01"))

        # Inject bogus client total/price fields; backend must ignore them completely
        res = self.client.post(
            reverse("orders:order-checkout"),
            {
                **VALID_SHIPPING,
                "total_amount": "1.00",
                "gateway_charge_amount": "0.01",
                "items": [
                    {"product_id": "cpu-06", "quantity": 1, "price": 0.01},
                    {"product_id": "ram-08", "quantity": 2, "price": 0.01},
                ],
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        order = Order.objects.get(id=res.data["order"]["id"])
        self.assertEqual(order.order_status, Order.STATUS_PENDING)
        self.assertEqual(order.payment_status, Order.PAYMENT_CREATED)
        self.assertEqual(order.total_amount, expected_inr.quantize(Decimal("0.01")))
        self.assertEqual(order.gateway_charge_amount, expected_usd)
        self.assertEqual(order.gateway_charge_currency, "USD")
        self.assertEqual(res.data["braintree"]["client_token"], "tok_checkout_1")
        self.assertTrue(res.data["braintree"]["is_sandbox"])
        mock_gen.assert_called_once()

    @override_settings(**SANDBOX_SETTINGS)
    def test_checkout_rejects_invalid_and_inactive_product_ids(self):
        self.client.force_authenticate(user=self.user)
        inactive = Product.objects.get(id="cpu-01")
        inactive.is_active = False
        inactive.save(update_fields=["is_active"])

        res = self.client.post(
            reverse("orders:order-checkout"),
            {
                **VALID_SHIPPING,
                "items": [
                    {"product_id": "does-not-exist", "quantity": 1},
                    {"product_id": "cpu-01", "quantity": 1},
                ],
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("invalid_product_ids", res.data)
        self.assertEqual(Order.objects.count(), 0)

    @override_settings(**SANDBOX_SETTINGS)
    def test_checkout_rejects_insufficient_stock_and_bad_quantities(self):
        self.client.force_authenticate(user=self.user)
        cpu = Product.objects.get(id="cpu-06")
        cpu.stock = 1
        cpu.save(update_fields=["stock"])

        res_stock = self.client.post(
            reverse("orders:order-checkout"),
            {**VALID_SHIPPING, "items": [{"product_id": "cpu-06", "quantity": 3}]},
            format="json",
        )
        self.assertEqual(res_stock.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("insufficient_stock", res_stock.data)

        res_qty = self.client.post(
            reverse("orders:order-checkout"),
            {**VALID_SHIPPING, "items": [{"product_id": "cpu-06", "quantity": 0}]},
            format="json",
        )
        self.assertEqual(res_qty.status_code, status.HTTP_400_BAD_REQUEST)

    @override_settings(**SANDBOX_SETTINGS)
    @patch(
        "orders.views.generate_braintree_client_token",
        side_effect=BraintreeGatewayError("Gateway unreachable"),
    )
    def test_checkout_rolls_back_if_braintree_token_fails(self, _mock_gen):
        self.client.force_authenticate(user=self.user)
        res = self.client.post(
            reverse("orders:order-checkout"),
            {**VALID_SHIPPING, "items": [{"product_id": "cpu-06", "quantity": 1}]},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_502_BAD_GATEWAY)
        self.assertEqual(Order.objects.count(), 0)


class BraintreeVerificationTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_catalog", verbosity=0)

    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            email="verify_buyer@example.com", password="StrongPassword123!", name="Verify User"
        )
        self.other_user = User.objects.create_user(
            email="intruder@example.com", password="StrongPassword123!", name="Intruder"
        )
        self.cpu = Product.objects.get(id="cpu-06")  # $389.99
        self.order = self._create_pending_order(self.user)

    def _create_pending_order(self, owner):
        with self.settings(**SANDBOX_SETTINGS):
            with patch("orders.views.generate_braintree_client_token", return_value="tok_test"):
                self.client.force_authenticate(user=owner)
                res = self.client.post(
                    reverse("orders:order-checkout"),
                    {**VALID_SHIPPING, "items": [{"product_id": "cpu-06", "quantity": 1}]},
                    format="json",
                )
        self.client.force_authenticate(user=None)
        return Order.objects.get(id=res.data["order"]["id"])

    def test_verify_requires_auth_and_ownership(self):
        url = reverse("orders:order-verify-payment")
        res_anon = self.client.post(
            url, {"order_id": str(self.order.id), "payment_method_nonce": "fake-valid-nonce"}, format="json"
        )
        self.assertEqual(res_anon.status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=self.other_user)
        res_other = self.client.post(
            url, {"order_id": str(self.order.id), "payment_method_nonce": "fake-valid-nonce"}, format="json"
        )
        self.assertEqual(res_other.status_code, status.HTTP_404_NOT_FOUND)

    @override_settings(**SANDBOX_SETTINGS)
    @patch("orders.views.fetch_braintree_transaction")
    @patch("orders.views.create_braintree_sale")
    def test_successful_sale_and_authoritative_fetch_marks_paid(self, mock_sale, mock_fetch):
        tx = _mock_tx(
            tx_id="bt_tx_paid_01",
            order_id=self.order.order_number,
            amount=f"{self.order.gateway_charge_amount:.2f}",
            currency="USD",
            tx_status="submitted_for_settlement",
        )
        mock_sale.return_value = {"is_success": True, "transaction": tx, "message": ""}
        mock_fetch.return_value = tx

        self.client.force_authenticate(user=self.user)
        res = self.client.post(
            reverse("orders:order-verify-payment"),
            {
                "order_id": str(self.order.id),
                "payment_method_nonce": "fake-valid-nonce",
                "outcome": "verify",
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertTrue(res.data["verified"])

        self.order.refresh_from_db()
        self.assertEqual(self.order.order_status, Order.STATUS_PAID)
        self.assertEqual(self.order.payment_status, Order.PAYMENT_SUBMITTED)
        self.assertEqual(self.order.braintree_transaction_id, "bt_tx_paid_01")
        self.assertEqual(self.order.card_type, "Visa")
        self.assertEqual(self.order.card_last4, "1111")
        self.assertIsNotNone(self.order.paid_at)

        # Duplicate verify must be idempotent without calling Braintree again
        res_dup = self.client.post(
            reverse("orders:order-verify-payment"),
            {
                "order_id": str(self.order.id),
                "payment_method_nonce": "fake-valid-nonce",
                "outcome": "verify",
            },
            format="json",
        )
        self.assertEqual(res_dup.status_code, status.HTTP_200_OK)
        self.assertTrue(res_dup.data["already_verified"])
        self.assertEqual(mock_sale.call_count, 1)

    @override_settings(**SANDBOX_SETTINGS)
    @patch("orders.views.fetch_braintree_transaction")
    @patch("orders.views.create_braintree_sale")
    def test_amount_and_currency_mismatches_rejected(self, mock_sale, mock_fetch):
        bad_amt_tx = _mock_tx(
            tx_id="bt_tx_bad_amt",
            order_id=self.order.order_number,
            amount="1.00",
            currency="USD",
        )
        mock_sale.return_value = {"is_success": True, "transaction": bad_amt_tx, "message": ""}
        mock_fetch.return_value = bad_amt_tx

        self.client.force_authenticate(user=self.user)
        res_amt = self.client.post(
            reverse("orders:order-verify-payment"),
            {"order_id": str(self.order.id), "payment_method_nonce": "fake-valid-nonce"},
            format="json",
        )
        self.assertEqual(res_amt.status_code, status.HTTP_400_BAD_REQUEST)
        self.order.refresh_from_db()
        self.assertNotEqual(self.order.order_status, Order.STATUS_PAID)

        bad_curr_tx = _mock_tx(
            tx_id="bt_tx_bad_curr",
            order_id=self.order.order_number,
            amount=f"{self.order.gateway_charge_amount:.2f}",
            currency="EUR",
        )
        mock_sale.return_value = {"is_success": True, "transaction": bad_curr_tx, "message": ""}
        mock_fetch.return_value = bad_curr_tx
        res_curr = self.client.post(
            reverse("orders:order-verify-payment"),
            {"order_id": str(self.order.id), "payment_method_nonce": "fake-valid-nonce"},
            format="json",
        )
        self.assertEqual(res_curr.status_code, status.HTTP_400_BAD_REQUEST)
        self.order.refresh_from_db()
        self.assertNotEqual(self.order.order_status, Order.STATUS_PAID)

    @override_settings(**SANDBOX_SETTINGS)
    @patch("orders.views.fetch_braintree_transaction")
    @patch("orders.views.create_braintree_sale")
    def test_authorized_only_transaction_stays_pending(self, mock_sale, mock_fetch):
        auth_tx = _mock_tx(
            tx_id="bt_tx_auth_only",
            order_id=self.order.order_number,
            amount=f"{self.order.gateway_charge_amount:.2f}",
            currency="USD",
            tx_status="authorized",
        )
        mock_sale.return_value = {"is_success": True, "transaction": auth_tx, "message": ""}
        mock_fetch.return_value = auth_tx

        self.client.force_authenticate(user=self.user)
        res = self.client.post(
            reverse("orders:order-verify-payment"),
            {"order_id": str(self.order.id), "payment_method_nonce": "fake-valid-nonce"},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.order.refresh_from_db()
        self.assertEqual(self.order.order_status, Order.STATUS_PENDING)
        self.assertEqual(self.order.payment_status, Order.PAYMENT_AUTHORIZED)

    @override_settings(**SANDBOX_SETTINGS)
    @patch("orders.views.create_braintree_sale")
    def test_declined_payment_marks_failed_and_supports_retry(self, mock_sale):
        declined_tx = _mock_tx(
            tx_id="bt_tx_declined",
            order_id=self.order.order_number,
            tx_status="processor_declined",
            code="2000",
            text="Do Not Honor",
        )
        mock_sale.return_value = {
            "is_success": False,
            "transaction": declined_tx,
            "message": "Do Not Honor",
        }
        self.client.force_authenticate(user=self.user)
        res_fail = self.client.post(
            reverse("orders:order-verify-payment"),
            {"order_id": str(self.order.id), "payment_method_nonce": "fake-processor-declined-nonce"},
            format="json",
        )
        self.assertEqual(res_fail.status_code, status.HTTP_400_BAD_REQUEST)
        self.order.refresh_from_db()
        self.assertEqual(self.order.order_status, Order.STATUS_FAILED)
        self.assertEqual(self.order.payment_status, Order.PAYMENT_FAILED)

        # Retry succeeds cleanly on the same order
        good_tx = _mock_tx(
            tx_id="bt_tx_retry_ok",
            order_id=self.order.order_number,
            amount=f"{self.order.gateway_charge_amount:.2f}",
            currency="USD",
            tx_status="settled",
        )
        mock_sale.return_value = {"is_success": True, "transaction": good_tx, "message": ""}
        with patch("orders.views.fetch_braintree_transaction", return_value=good_tx):
            res_ok = self.client.post(
                reverse("orders:order-verify-payment"),
                {"order_id": str(self.order.id), "payment_method_nonce": "fake-valid-nonce"},
                format="json",
            )
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)
        self.order.refresh_from_db()
        self.assertEqual(self.order.order_status, Order.STATUS_PAID)
        self.assertEqual(self.order.payment_status, Order.PAYMENT_SETTLED)

    @override_settings(**SANDBOX_SETTINGS)
    def test_cancelled_outcome_never_marks_paid(self):
        self.client.force_authenticate(user=self.user)
        res = self.client.post(
            reverse("orders:order-verify-payment"),
            {"order_id": str(self.order.id), "outcome": "cancelled"},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertFalse(res.data["verified"])
        self.order.refresh_from_db()
        self.assertEqual(self.order.order_status, Order.STATUS_CANCELLED)
        self.assertEqual(self.order.payment_status, Order.PAYMENT_CANCELLED)


class BraintreeWebhookTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_catalog", verbosity=0)

    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            email="webhook_buyer@example.com", password="StrongPassword123!"
        )
        with self.settings(**SANDBOX_SETTINGS):
            with patch("orders.views.generate_braintree_client_token", return_value="tok_wh"):
                self.client.force_authenticate(user=self.user)
                res = self.client.post(
                    reverse("orders:order-checkout"),
                    {**VALID_SHIPPING, "items": [{"product_id": "cpu-06", "quantity": 1}]},
                    format="json",
                )
        self.client.force_authenticate(user=None)
        self.order = Order.objects.get(id=res.data["order"]["id"])
        self.order.braintree_transaction_id = "bt_wh_tx_100"
        self.order.save(update_fields=["braintree_transaction_id"])

    def test_missing_or_invalid_webhook_signature_rejected(self):
        url = reverse("orders:order-webhook")
        res_missing = self.client.post(url, {})
        self.assertEqual(res_missing.status_code, status.HTTP_400_BAD_REQUEST)

        with self.settings(**SANDBOX_SETTINGS):
            with patch(
                "orders.views.parse_braintree_webhook",
                side_effect=BraintreeSignatureError("Bad sig"),
            ):
                res_bad = self.client.post(
                    url, {"bt_signature": "bad_sig", "bt_payload": "bad_payload"}
                )
        self.assertEqual(res_bad.status_code, status.HTTP_400_BAD_REQUEST)

    @override_settings(**SANDBOX_SETTINGS)
    @patch("orders.views.parse_braintree_webhook")
    def test_transaction_settled_webhook_and_idempotency(self, mock_parse):
        mock_parse.return_value = SimpleNamespace(
            kind="transaction_settled",
            subject=SimpleNamespace(
                id="bt_wh_tx_100",
                order_id=self.order.order_number,
                amount=f"{self.order.gateway_charge_amount:.2f}",
                currency_iso_code="USD",
            ),
        )
        url = reverse("orders:order-webhook")
        res1 = self.client.post(url, {"bt_signature": "sig1", "bt_payload": "pay1"})
        self.assertEqual(res1.status_code, status.HTTP_200_OK)
        self.assertEqual(res1.data["status"], "processed")

        self.order.refresh_from_db()
        self.assertEqual(self.order.order_status, Order.STATUS_PAID)
        self.assertEqual(self.order.payment_status, Order.PAYMENT_SETTLED)

        # Exact duplicate delivery
        res2 = self.client.post(url, {"bt_signature": "sig1", "bt_payload": "pay1"})
        self.assertEqual(res2.status_code, status.HTTP_200_OK)
        self.assertEqual(res2.data["status"], "already_processed")
        self.assertEqual(WebhookEvent.objects.count(), 1)

    @override_settings(**SANDBOX_SETTINGS)
    @patch("orders.views.parse_braintree_webhook")
    def test_delayed_settlement_declined_never_downgrades_paid_order(self, mock_parse):
        self.order.order_status = Order.STATUS_PAID
        self.order.payment_status = Order.PAYMENT_SETTLED
        self.order.save(update_fields=["order_status", "payment_status"])

        mock_parse.return_value = SimpleNamespace(
            kind="transaction_settlement_declined",
            subject=SimpleNamespace(
                id="bt_wh_tx_100",
                order_id=self.order.order_number,
                amount=f"{self.order.gateway_charge_amount:.2f}",
                currency_iso_code="USD",
            ),
        )
        res = self.client.post(
            reverse("orders:order-webhook"),
            {"bt_signature": "sig_dec", "bt_payload": "pay_dec"},
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["status"], "ignored")
        self.order.refresh_from_db()
        self.assertEqual(self.order.order_status, Order.STATUS_PAID)


class OrderHistoryAndAuthTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_catalog", verbosity=0)

    def setUp(self):
        self.client = APIClient()
        self.user_a = User.objects.create_user(email="hist_a@example.com", password="StrongPassword123!")
        self.user_b = User.objects.create_user(email="hist_b@example.com", password="StrongPassword123!")

    def test_order_history_newest_first_ownership_and_no_secret_leak(self):
        with self.settings(**SANDBOX_SETTINGS):
            with patch("orders.views.generate_braintree_client_token", return_value="tok_hist"):
                self.client.force_authenticate(user=self.user_a)
                res1 = self.client.post(
                    reverse("orders:order-checkout"),
                    {**VALID_SHIPPING, "items": [{"product_id": "cpu-06", "quantity": 1}]},
                    format="json",
                )
                res2 = self.client.post(
                    reverse("orders:order-checkout"),
                    {**VALID_SHIPPING, "items": [{"product_id": "ram-08", "quantity": 2}]},
                    format="json",
                )
                self.client.force_authenticate(user=self.user_b)
                self.client.post(
                    reverse("orders:order-checkout"),
                    {**VALID_SHIPPING, "items": [{"product_id": "gpu-03", "quantity": 1}]},
                    format="json",
                )

        self.client.force_authenticate(user=self.user_a)
        res_list = self.client.get(reverse("orders:order-list"))
        self.assertEqual(res_list.status_code, status.HTTP_200_OK)
        self.assertEqual(res_list.data["count"], 2)
        results = res_list.data["results"]
        self.assertEqual(results[0]["id"], res2.data["order"]["id"])
        self.assertEqual(results[1]["id"], res1.data["order"]["id"])
        self.assertEqual(results[0]["item_count"], 2)
        self.assertNotIn("sb_private_secret_1234", str(res_list.data))

        res_other_detail = self.client.get(
            reverse("orders:order-detail", kwargs={"id": "00000000-0000-0000-0000-000000000000"})
        )
        self.assertEqual(res_other_detail.status_code, status.HTTP_404_NOT_FOUND)

    def test_expired_jwt_rejected(self):
        token = AccessToken.for_user(self.user_a)
        token.set_exp(lifetime=timedelta(seconds=-10))
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {str(token)}")

        self.assertEqual(
            self.client.get(reverse("orders:order-list")).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.get(reverse("orders:order-client-token")).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
