import hashlib
import logging
from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from drf_spectacular.utils import extend_schema

from catalog.models import Product
from catalog.pricing import get_product_inr_price, get_usd_to_inr_rate, inr_to_paise
from .models import Order, OrderItem, WebhookEvent
from .serializers import (
    CheckoutRequestSerializer,
    OrderSerializer,
    VerifyPaymentRequestSerializer,
)
from .services.braintree_client import (
    AUTHORIZED_TRANSACTION_STATUSES,
    PAID_TRANSACTION_STATUSES,
    BraintreeConfigError,
    BraintreeGatewayError,
    BraintreeSignatureError,
    create_braintree_sale,
    fetch_braintree_transaction,
    generate_braintree_client_token,
    get_braintree_charge_currency,
    parse_braintree_webhook,
)

logger = logging.getLogger(__name__)


class BraintreeClientTokenView(APIView):
    """Issue a short-lived Braintree Sandbox Drop-in client token to authenticated users."""

    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        try:
            charge_currency = get_braintree_charge_currency()
            token = generate_braintree_client_token()
        except BraintreeConfigError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except BraintreeGatewayError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        return Response(
            {
                "client_token": token,
                "charge_currency": charge_currency,
                "is_sandbox": True,
            },
            status=status.HTTP_200_OK,
        )


class CheckoutCreateView(APIView):
    """
    Validate checkout shipping details and catalog items, compute authoritative
    INR & USD totals server-side, create a PENDING PcLoom Order, and return a
    Braintree Sandbox Drop-in client token.
    """

    permission_classes = [IsAuthenticated]

    @extend_schema(request=CheckoutRequestSerializer, responses={201: OrderSerializer})
    def post(self, request, *args, **kwargs):
        serializer = CheckoutRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        # Aggregate quantities for duplicate product_id entries
        requested_quantities = {}
        for entry in data["items"]:
            pid = entry["product_id"]
            requested_quantities[pid] = requested_quantities.get(pid, 0) + entry["quantity"]

        product_ids = list(requested_quantities.keys())

        with transaction.atomic():
            products = list(
                Product.objects.select_for_update()
                .select_related("category")
                .filter(id__in=product_ids)
            )
            products_by_id = {p.id: p for p in products}

            missing_ids = [pid for pid in product_ids if pid not in products_by_id]
            inactive_ids = [
                pid
                for pid in product_ids
                if pid in products_by_id and not products_by_id[pid].is_active
            ]
            invalid_ids = missing_ids + inactive_ids
            if invalid_ids:
                return Response(
                    {
                        "error": (
                            "One or more selected components do not exist or are inactive "
                            f"in the PcLoom catalog: {', '.join(invalid_ids)}"
                        ),
                        "invalid_product_ids": invalid_ids,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            insufficient = []
            for pid, qty in requested_quantities.items():
                product = products_by_id[pid]
                if qty > product.stock:
                    insufficient.append(
                        {
                            "product_id": pid,
                            "name": product.name,
                            "requested": qty,
                            "available": product.stock,
                        }
                    )
            if insufficient:
                return Response(
                    {
                        "error": "Insufficient stock for one or more selected components.",
                        "insufficient_stock": insufficient,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Calculate authoritative INR & USD totals strictly from DB catalog prices
            rate = get_usd_to_inr_rate()
            subtotal = Decimal("0.00")
            usd_total = Decimal("0.00")
            line_items_payload = []

            for pid in product_ids:
                product = products_by_id[pid]
                qty = requested_quantities[pid]
                unit_inr = get_product_inr_price(product)
                line_total = (unit_inr * qty).quantize(Decimal("0.01"))
                subtotal += line_total
                usd_total += (Decimal(str(product.price)) * qty).quantize(Decimal("0.01"))
                line_items_payload.append(
                    {
                        "product": product,
                        "product_name_snapshot": f"{product.brand} {product.name}".strip(),
                        "category_snapshot": product.category.name,
                        "usd_price_snapshot": product.price,
                        "unit_price_snapshot": unit_inr,
                        "quantity": qty,
                        "line_total": line_total,
                    }
                )

            total_amount = subtotal
            amount_paise = inr_to_paise(total_amount)

            try:
                charge_currency = get_braintree_charge_currency()
                client_token = generate_braintree_client_token()
            except BraintreeConfigError as exc:
                transaction.set_rollback(True)
                return Response(
                    {"error": str(exc)},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            except BraintreeGatewayError as exc:
                transaction.set_rollback(True)
                return Response(
                    {"error": str(exc)},
                    status=status.HTTP_502_BAD_GATEWAY,
                )

            gateway_charge_amount = (
                usd_total.quantize(Decimal("0.01"))
                if charge_currency == "USD"
                else total_amount.quantize(Decimal("0.01"))
            )

            order = Order.objects.create(
                user=request.user,
                customer_name=data["customer_name"],
                email=data["email"],
                phone=data["phone"],
                address_line=data["address_line"],
                city=data["city"],
                state=data["state"],
                postal_code=data["postal_code"],
                subtotal=subtotal,
                total_amount=total_amount,
                amount_paise=amount_paise,
                currency="INR",
                exchange_rate_snapshot=rate,
                gateway_provider="braintree",
                gateway_charge_amount=gateway_charge_amount,
                gateway_charge_currency=charge_currency,
                order_status=Order.STATUS_PENDING,
                payment_status=Order.PAYMENT_CREATED,
                is_demo_order=True,
            )

            OrderItem.objects.bulk_create(
                [OrderItem(order=order, **item_data) for item_data in line_items_payload]
            )

        order_data = OrderSerializer(order).data
        return Response(
            {
                "message": "Demo order initialized in PENDING state. Complete Braintree Sandbox payment to confirm.",
                "order": order_data,
                "braintree": {
                    "client_token": client_token,
                    "charge_amount": f"{order.gateway_charge_amount:.2f}",
                    "charge_currency": order.gateway_charge_currency,
                    "is_sandbox": True,
                },
            },
            status=status.HTTP_201_CREATED,
        )


class VerifyPaymentView(APIView):
    """
    Server-side Braintree Sandbox transaction settlement & verification endpoint.
    Executes gateway.transaction.sale() using strictly server-computed amounts,
    verifies authoritative transaction state via gateway.transaction.find(), and
    only marks an order PAID when settlement/submission succeeds.
    """

    permission_classes = [IsAuthenticated]

    @extend_schema(request=VerifyPaymentRequestSerializer, responses={200: OrderSerializer})
    def post(self, request, *args, **kwargs):
        serializer = VerifyPaymentRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        order_id = data["order_id"]
        nonce = data["payment_method_nonce"]
        outcome = data["outcome"]
        client_failure_reason = (data.get("failure_reason") or "").strip()

        with transaction.atomic():
            try:
                order = (
                    Order.objects.select_for_update()
                    .prefetch_related("items__product")
                    .get(id=order_id, user=request.user)
                )
            except Order.DoesNotExist:
                return Response(
                    {"error": "Order not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Never overwrite an already confirmed PAID order
            if order.order_status == Order.STATUS_PAID:
                return Response(
                    {
                        "message": "Payment has already been verified for this order.",
                        "verified": True,
                        "already_verified": True,
                        "order": OrderSerializer(order).data,
                    },
                    status=status.HTTP_200_OK,
                )

            if outcome == VerifyPaymentRequestSerializer.OUTCOME_CANCELLED:
                if order.order_status == Order.STATUS_PENDING:
                    order.order_status = Order.STATUS_CANCELLED
                    order.payment_status = Order.PAYMENT_CANCELLED
                    order.failure_reason = (
                        client_failure_reason
                        or "Checkout was cancelled before submitting payment."
                    )
                    order.save(
                        update_fields=[
                            "order_status",
                            "payment_status",
                            "failure_reason",
                            "updated_at",
                        ]
                    )
                return Response(
                    {
                        "message": "Checkout cancellation recorded. Order is not paid.",
                        "verified": False,
                        "order": OrderSerializer(order).data,
                    },
                    status=status.HTTP_200_OK,
                )

            if outcome == VerifyPaymentRequestSerializer.OUTCOME_FAILED:
                order.order_status = Order.STATUS_FAILED
                order.payment_status = Order.PAYMENT_FAILED
                order.failure_reason = (
                    client_failure_reason or "Payment failed inside Braintree Drop-in UI."
                )
                order.save(
                    update_fields=[
                        "order_status",
                        "payment_status",
                        "failure_reason",
                        "updated_at",
                    ]
                )
                return Response(
                    {
                        "message": "Payment failure recorded. Order is not paid.",
                        "verified": False,
                        "order": OrderSerializer(order).data,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # 1. Submit sale on Braintree Sandbox using server-computed amount only
            try:
                sale_res = create_braintree_sale(order, nonce)
            except BraintreeConfigError as exc:
                return Response(
                    {"error": str(exc)},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            except BraintreeGatewayError as exc:
                return Response(
                    {"error": str(exc)},
                    status=status.HTTP_502_BAD_GATEWAY,
                )

            tx_summary = sale_res.get("transaction")
            if not sale_res.get("is_success") or not tx_summary or not tx_summary.get("id"):
                if tx_summary and tx_summary.get("id"):
                    order.braintree_transaction_id = tx_summary["id"]
                    order.payment_method_type = tx_summary.get("payment_instrument_type", "")
                    order.card_type = tx_summary.get("card_type", "")
                    order.card_last4 = tx_summary.get("card_last4", "")
                    order.processor_response_code = tx_summary.get("processor_response_code", "")
                    order.processor_response_text = tx_summary.get("processor_response_text", "")
                order.order_status = Order.STATUS_FAILED
                order.payment_status = Order.PAYMENT_FAILED
                order.failure_reason = (
                    sale_res.get("message") or "Braintree Sandbox declined the transaction."
                )[:500]
                order.save(
                    update_fields=[
                        "braintree_transaction_id",
                        "payment_method_type",
                        "card_type",
                        "card_last4",
                        "processor_response_code",
                        "processor_response_text",
                        "order_status",
                        "payment_status",
                        "failure_reason",
                        "updated_at",
                    ]
                )
                return Response(
                    {
                        "error": order.failure_reason,
                        "verified": False,
                        "order": OrderSerializer(order).data,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # 2. Fetch authoritative transaction directly from Braintree Sandbox API
            tx_id = tx_summary["id"]
            try:
                auth_tx = fetch_braintree_transaction(tx_id)
            except BraintreeConfigError as exc:
                return Response(
                    {"error": str(exc)},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            except BraintreeGatewayError as exc:
                return Response(
                    {"error": str(exc)},
                    status=status.HTTP_502_BAD_GATEWAY,
                )

            # 3. Validate ID, order reference, exact charge amount, and currency
            if auth_tx["id"] != tx_id:
                return Response(
                    {"error": "Braintree transaction ID mismatch detected."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if auth_tx["order_id"] and auth_tx["order_id"] != order.order_number:
                return Response(
                    {"error": "Transaction does not belong to this PcLoom order."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if auth_tx["amount"] != order.gateway_charge_amount.quantize(Decimal("0.01")):
                return Response(
                    {
                        "error": (
                            f"Transaction amount mismatch: expected {order.gateway_charge_amount:.2f}, "
                            f"received {auth_tx['amount']:.2f}."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if auth_tx["currency_iso_code"] != order.gateway_charge_currency:
                return Response(
                    {
                        "error": (
                            f"Transaction currency mismatch: expected {order.gateway_charge_currency}, "
                            f"received {auth_tx['currency_iso_code']}."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Populate non-sensitive transaction metadata
            order.braintree_transaction_id = auth_tx["id"]
            order.payment_method_type = auth_tx["payment_instrument_type"]
            order.card_type = auth_tx["card_type"]
            order.card_last4 = auth_tx["card_last4"]
            order.processor_response_code = auth_tx["processor_response_code"]
            order.processor_response_text = auth_tx["processor_response_text"]

            tx_status = auth_tx["status"]

            if tx_status in PAID_TRANSACTION_STATUSES:
                order.order_status = Order.STATUS_PAID
                order.payment_status = (
                    Order.PAYMENT_SETTLED
                    if tx_status in ("settled", "settlement_confirmed")
                    else Order.PAYMENT_SUBMITTED
                )
                order.failure_reason = ""
                order.paid_at = timezone.now()
                order.save(
                    update_fields=[
                        "braintree_transaction_id",
                        "payment_method_type",
                        "card_type",
                        "card_last4",
                        "processor_response_code",
                        "processor_response_text",
                        "order_status",
                        "payment_status",
                        "failure_reason",
                        "paid_at",
                        "updated_at",
                    ]
                )
                return Response(
                    {
                        "message": "Braintree Sandbox payment verified and demo order confirmed.",
                        "verified": True,
                        "already_verified": False,
                        "order": OrderSerializer(order).data,
                    },
                    status=status.HTTP_200_OK,
                )

            if tx_status in AUTHORIZED_TRANSACTION_STATUSES:
                order.order_status = Order.STATUS_PENDING
                order.payment_status = Order.PAYMENT_AUTHORIZED
                order.failure_reason = (
                    "Transaction is authorized only and awaiting settlement."
                )
                order.save(
                    update_fields=[
                        "braintree_transaction_id",
                        "payment_method_type",
                        "card_type",
                        "card_last4",
                        "processor_response_code",
                        "processor_response_text",
                        "order_status",
                        "payment_status",
                        "failure_reason",
                        "updated_at",
                    ]
                )
                return Response(
                    {
                        "error": order.failure_reason,
                        "verified": False,
                        "order": OrderSerializer(order).data,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            order.order_status = Order.STATUS_FAILED
            order.payment_status = Order.PAYMENT_FAILED
            order.failure_reason = (
                auth_tx["processor_response_text"]
                or f"Transaction status '{tx_status}' could not confirm order."
            )
            order.save(
                update_fields=[
                    "braintree_transaction_id",
                    "payment_method_type",
                    "card_type",
                    "card_last4",
                    "processor_response_code",
                    "processor_response_text",
                    "order_status",
                    "payment_status",
                    "failure_reason",
                    "updated_at",
                ]
            )
            return Response(
                {
                    "error": order.failure_reason,
                    "verified": False,
                    "order": OrderSerializer(order).data,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )


@method_decorator(csrf_exempt, name="dispatch")
class BraintreeWebhookView(APIView):
    """
    Braintree Sandbox Webhook Receiver.
    - Accepts unauthenticated Braintree HTTP POST deliveries (CSRF-exempt).
    - Verifies bt_signature and bt_payload via gateway.webhook_notification.parse().
    - Handles transaction_settled, transaction_disbursed, transaction_settlement_declined,
      and check webhooks idempotently.
    """

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        bt_signature = (
            request.POST.get("bt_signature")
            or (request.data.get("bt_signature") if isinstance(request.data, dict) else "")
            or ""
        ).strip()
        bt_payload = (
            request.POST.get("bt_payload")
            or (request.data.get("bt_payload") if isinstance(request.data, dict) else "")
            or ""
        ).strip()

        if not bt_signature or not bt_payload:
            logger.warning("Rejected Braintree webhook missing bt_signature or bt_payload.")
            return Response(
                {"error": "Missing bt_signature or bt_payload."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            notification = parse_braintree_webhook(bt_signature, bt_payload)
        except BraintreeConfigError as exc:
            logger.error("Braintree webhook rejected due to missing sandbox configuration.")
            return Response(
                {"error": str(exc)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except BraintreeSignatureError:
            logger.warning("Rejected Braintree webhook due to invalid signature.")
            return Response(
                {"error": "Invalid Braintree webhook signature."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        kind = str(getattr(notification, "kind", "") or "").strip().lower()
        digest = hashlib.sha256(f"{bt_signature}:{bt_payload}".encode("utf-8")).hexdigest()
        event_id = f"bt:{kind}:{digest[:48]}"

        try:
            with transaction.atomic():
                existing = (
                    WebhookEvent.objects.select_for_update()
                    .filter(event_id=event_id)
                    .first()
                )
                if existing:
                    return Response(
                        {
                            "status": "already_processed",
                            "event_id": event_id,
                            "event": kind,
                        },
                        status=status.HTTP_200_OK,
                    )

                if kind == "check":
                    WebhookEvent.objects.create(
                        event_id=event_id,
                        event_type=kind,
                        processing_status=WebhookEvent.STATUS_PROCESSED,
                        notes="Braintree webhook connectivity check succeeded.",
                    )
                    return Response(
                        {"status": "processed", "event": kind, "event_id": event_id},
                        status=status.HTTP_200_OK,
                    )

                supported_kinds = (
                    "transaction_settled",
                    "transaction_settlement_declined",
                    "transaction_disbursed",
                )
                if kind not in supported_kinds:
                    WebhookEvent.objects.create(
                        event_id=event_id,
                        event_type=kind or "unknown",
                        processing_status=WebhookEvent.STATUS_IGNORED,
                        notes=f"Ignored unsupported Braintree webhook '{kind}'.",
                    )
                    return Response(
                        {"status": "ignored", "event": kind, "event_id": event_id},
                        status=status.HTTP_200_OK,
                    )

                subject = getattr(notification, "subject", None) or {}
                tx_obj = (
                    subject.get("transaction")
                    if isinstance(subject, dict)
                    else getattr(subject, "transaction", None)
                ) or subject

                tx_id = (
                    (tx_obj.get("id") if isinstance(tx_obj, dict) else getattr(tx_obj, "id", ""))
                    or ""
                ).strip()
                tx_order_num = (
                    (
                        tx_obj.get("order_id")
                        if isinstance(tx_obj, dict)
                        else getattr(tx_obj, "order_id", "")
                    )
                    or ""
                ).strip()
                raw_amount = (
                    tx_obj.get("amount")
                    if isinstance(tx_obj, dict)
                    else getattr(tx_obj, "amount", None)
                )
                tx_currency = (
                    (
                        tx_obj.get("currency_iso_code")
                        if isinstance(tx_obj, dict)
                        else getattr(tx_obj, "currency_iso_code", "")
                    )
                    or ""
                ).strip().upper()

                if not tx_id:
                    return Response(
                        {"error": "Malformed webhook payload: missing transaction ID."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                order = None
                if tx_id:
                    order = (
                        Order.objects.select_for_update()
                        .filter(braintree_transaction_id=tx_id)
                        .first()
                    )
                if order is None and tx_order_num:
                    order = (
                        Order.objects.select_for_update()
                        .filter(order_number=tx_order_num)
                        .first()
                    )

                if order is None:
                    WebhookEvent.objects.create(
                        event_id=event_id,
                        event_type=kind,
                        gateway_transaction_id=tx_id,
                        processing_status=WebhookEvent.STATUS_IGNORED,
                        notes="Ignored: no matching local order found.",
                    )
                    return Response(
                        {"status": "ignored", "reason": "Unknown order", "event_id": event_id},
                        status=status.HTTP_200_OK,
                    )

                if raw_amount is not None:
                    try:
                        tx_amount = Decimal(str(raw_amount)).quantize(Decimal("0.01"))
                    except Exception:
                        return Response(
                            {"error": "Malformed webhook transaction amount."},
                            status=status.HTTP_400_BAD_REQUEST,
                        )
                    if tx_amount != order.gateway_charge_amount.quantize(Decimal("0.01")):
                        return Response(
                            {"error": "Webhook amount mismatch."},
                            status=status.HTTP_400_BAD_REQUEST,
                        )

                if tx_currency and tx_currency != order.gateway_charge_currency:
                    return Response(
                        {"error": "Webhook currency mismatch."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                if kind in ("transaction_settled", "transaction_disbursed"):
                    if order.order_status == Order.STATUS_PAID:
                        if order.payment_status != Order.PAYMENT_SETTLED:
                            order.payment_status = Order.PAYMENT_SETTLED
                            order.save(update_fields=["payment_status", "updated_at"])
                        WebhookEvent.objects.create(
                            event_id=event_id,
                            event_type=kind,
                            order=order,
                            gateway_transaction_id=tx_id,
                            processing_status=WebhookEvent.STATUS_PROCESSED,
                            notes=f"Updated/acknowledged settled state via '{kind}'.",
                        )
                    else:
                        order.order_status = Order.STATUS_PAID
                        order.payment_status = Order.PAYMENT_SETTLED
                        order.braintree_transaction_id = tx_id
                        order.failure_reason = ""
                        order.paid_at = order.paid_at or timezone.now()
                        order.save(
                            update_fields=[
                                "order_status",
                                "payment_status",
                                "braintree_transaction_id",
                                "failure_reason",
                                "paid_at",
                                "updated_at",
                            ]
                        )
                        WebhookEvent.objects.create(
                            event_id=event_id,
                            event_type=kind,
                            order=order,
                            gateway_transaction_id=tx_id,
                            processing_status=WebhookEvent.STATUS_PROCESSED,
                            notes=f"Confirmed order PAID via '{kind}' webhook.",
                        )

                elif kind == "transaction_settlement_declined":
                    if order.order_status == Order.STATUS_PAID:
                        WebhookEvent.objects.create(
                            event_id=event_id,
                            event_type=kind,
                            order=order,
                            gateway_transaction_id=tx_id,
                            processing_status=WebhookEvent.STATUS_IGNORED,
                            notes="Ignored delayed settlement_declined: order is already PAID.",
                        )
                        return Response(
                            {"status": "ignored", "reason": "Order already PAID", "event_id": event_id},
                            status=status.HTTP_200_OK,
                        )

                    order.order_status = Order.STATUS_FAILED
                    order.payment_status = Order.PAYMENT_FAILED
                    order.braintree_transaction_id = tx_id
                    order.failure_reason = "Transaction settlement was declined in Braintree Sandbox."
                    order.save(
                        update_fields=[
                            "order_status",
                            "payment_status",
                            "braintree_transaction_id",
                            "failure_reason",
                            "updated_at",
                        ]
                    )
                    WebhookEvent.objects.create(
                        event_id=event_id,
                        event_type=kind,
                        order=order,
                        gateway_transaction_id=tx_id,
                        processing_status=WebhookEvent.STATUS_PROCESSED,
                        notes="Marked order FAILED via transaction_settlement_declined webhook.",
                    )

                return Response(
                    {"status": "processed", "event": kind, "event_id": event_id},
                    status=status.HTTP_200_OK,
                )

        except Exception:
            logger.exception("Unhandled error processing Braintree webhook event %s.", event_id)
            return Response(
                {"error": "Webhook processing failed."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class OrderListView(generics.ListAPIView):
    """List orders belonging exclusively to the authenticated customer, newest first."""

    permission_classes = [IsAuthenticated]
    serializer_class = OrderSerializer

    def get_queryset(self):
        return (
            Order.objects.filter(user=self.request.user)
            .prefetch_related("items__product")
            .order_by("-created_at")
        )


class OrderDetailView(generics.RetrieveAPIView):
    """Retrieve a single order owned by the authenticated customer."""

    permission_classes = [IsAuthenticated]
    serializer_class = OrderSerializer
    lookup_field = "id"

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related("items__product")
