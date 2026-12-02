"""
Official Braintree (PayPal) Python SDK wrapper restricted strictly to Sandbox Mode.
"""

from decimal import Decimal
import braintree
import braintree.exceptions
from django.conf import settings


class BraintreeConfigError(Exception):
    """Raised when Braintree sandbox credentials are missing, placeholder, or non-sandbox."""


class BraintreeGatewayError(Exception):
    """Raised when communicating with Braintree Sandbox APIs fails or returns malformed data."""


class BraintreeSignatureError(Exception):
    """Raised when Braintree webhook signature verification fails."""


_PLACEHOLDER_VALUES = (
    "",
    "braintree_merchant_id_placeholder",
    "braintree_public_key_placeholder",
    "braintree_private_key_placeholder",
)
_ALLOWED_CHARGE_CURRENCIES = ("USD", "INR")
_BRAINTREE_TIMEOUT_SECONDS = 10

PAID_TRANSACTION_STATUSES = {
    "submitted_for_settlement",
    "settling",
    "settled",
    "settlement_confirmed",
    "settlement_pending",
}
AUTHORIZED_TRANSACTION_STATUSES = {"authorized", "authorizing"}
FAILED_TRANSACTION_STATUSES = {
    "failed",
    "gateway_rejected",
    "processor_declined",
    "settlement_declined",
    "settlement_failed",
    "voided",
    "authorization_expired",
}


def get_braintree_charge_currency() -> str:
    """Return configured Braintree Sandbox charge currency (USD default, or INR)."""
    raw = (getattr(settings, "BRAINTREE_CHARGE_CURRENCY", "USD") or "USD").strip().upper()
    if raw not in _ALLOWED_CHARGE_CURRENCIES:
        raise BraintreeConfigError(
            f"Unsupported BRAINTREE_CHARGE_CURRENCY '{raw}'. Must be USD or INR."
        )
    return raw


def get_braintree_credentials():
    """Validate and return Braintree Sandbox credentials, blocking Production/Live mode."""
    env_mode = (getattr(settings, "BRAINTREE_ENV", "sandbox") or "sandbox").strip().lower()
    if env_mode != "sandbox":
        raise BraintreeConfigError(
            "Braintree Production/Live mode is forbidden. Configure BRAINTREE_ENV=sandbox only."
        )

    merchant_id = (getattr(settings, "BRAINTREE_MERCHANT_ID", "") or "").strip()
    public_key = (getattr(settings, "BRAINTREE_PUBLIC_KEY", "") or "").strip()
    private_key = (getattr(settings, "BRAINTREE_PRIVATE_KEY", "") or "").strip()
    merchant_account_id = (
        getattr(settings, "BRAINTREE_MERCHANT_ACCOUNT_ID", "") or ""
    ).strip() or None

    if (
        merchant_id in _PLACEHOLDER_VALUES
        or public_key in _PLACEHOLDER_VALUES
        or private_key in _PLACEHOLDER_VALUES
    ):
        raise BraintreeConfigError(
            "Braintree Sandbox credentials are not configured in backend environment variables."
        )

    return merchant_id, public_key, private_key, merchant_account_id


def get_braintree_gateway():
    """Return an authenticated BraintreeGateway strictly configured for Sandbox."""
    merchant_id, public_key, private_key, merchant_account_id = get_braintree_credentials()
    config = braintree.Configuration(
        environment=braintree.Environment.Sandbox,
        merchant_id=merchant_id,
        public_key=public_key,
        private_key=private_key,
        timeout=_BRAINTREE_TIMEOUT_SECONDS,
    )
    return braintree.BraintreeGateway(config), merchant_account_id


def generate_braintree_client_token() -> str:
    """Generate a short-lived Drop-in client token from Braintree Sandbox."""
    gateway, merchant_account_id = get_braintree_gateway()
    params = {}
    if merchant_account_id:
        params["merchant_account_id"] = merchant_account_id

    try:
        token = gateway.client_token.generate(params) if params else gateway.client_token.generate()
    except Exception as exc:
        raise BraintreeGatewayError(
            f"Failed to generate Braintree Sandbox client token: {exc}"
        ) from exc

    if not token or not isinstance(token, str):
        raise BraintreeGatewayError("Braintree returned an invalid client token.")
    return token


def _serialize_transaction(tx) -> dict:
    """Extract normalized, non-sensitive attributes from a Braintree Transaction object."""
    card = getattr(tx, "credit_card_details", None)
    paypal = getattr(tx, "paypal_details", None)
    card_type = (getattr(card, "card_type", None) or "") if card else ""
    card_last4 = (getattr(card, "last_4", None) or "") if card else ""
    if not card_type and paypal:
        card_type = "PayPal"

    raw_amount = getattr(tx, "amount", None)
    try:
        amount_dec = Decimal(str(raw_amount)).quantize(Decimal("0.01"))
    except Exception as exc:
        raise BraintreeGatewayError("Malformed transaction amount returned by Braintree.") from exc

    return {
        "id": (getattr(tx, "id", None) or "").strip(),
        "order_id": (getattr(tx, "order_id", None) or "").strip(),
        "amount": amount_dec,
        "currency_iso_code": (getattr(tx, "currency_iso_code", None) or "").strip().upper(),
        "status": (getattr(tx, "status", None) or "").strip().lower(),
        "payment_instrument_type": (getattr(tx, "payment_instrument_type", None) or "").strip(),
        "card_type": str(card_type or "")[:50],
        "card_last4": str(card_last4 or "")[:8],
        "processor_response_code": str(getattr(tx, "processor_response_code", None) or "")[:32],
        "processor_response_text": str(getattr(tx, "processor_response_text", None) or "")[:255],
    }


def create_braintree_sale(order, payment_method_nonce: str) -> dict:
    """
    Execute a Braintree Sandbox sale for the given Order using strictly server-computed
    gateway_charge_amount and order_number.
    """
    gateway, merchant_account_id = get_braintree_gateway()
    payload = {
        "amount": f"{order.gateway_charge_amount:.2f}",
        "payment_method_nonce": payment_method_nonce,
        "order_id": order.order_number,
        "options": {
            "submit_for_settlement": True,
        },
    }
    if merchant_account_id:
        payload["merchant_account_id"] = merchant_account_id

    try:
        result = gateway.transaction.sale(payload)
    except Exception as exc:
        raise BraintreeGatewayError(f"Braintree transaction request failed: {exc}") from exc

    tx_obj = getattr(result, "transaction", None)
    tx_data = _serialize_transaction(tx_obj) if tx_obj else None

    if getattr(result, "is_success", False) and tx_data:
        return {
            "is_success": True,
            "transaction": tx_data,
            "message": "",
        }

    deep_errors = []
    if getattr(result, "errors", None):
        deep_errors = [
            getattr(err, "message", "")
            for err in getattr(result.errors, "deep_errors", [])
            if getattr(err, "message", "")
        ]
    err_message = (
        "; ".join(deep_errors)
        or getattr(result, "message", "")
        or (tx_data or {}).get("processor_response_text")
        or "Transaction was declined by Braintree Sandbox."
    )
    return {
        "is_success": False,
        "transaction": tx_data,
        "message": err_message,
    }


def fetch_braintree_transaction(transaction_id: str) -> dict:
    """Fetch authoritative transaction state directly from Braintree Sandbox API."""
    gateway, _ = get_braintree_gateway()
    try:
        tx = gateway.transaction.find(transaction_id)
    except Exception as exc:
        raise BraintreeGatewayError(
            f"Failed to retrieve transaction from Braintree Sandbox: {exc}"
        ) from exc

    if tx is None:
        raise BraintreeGatewayError("Transaction not found on Braintree Sandbox.")
    return _serialize_transaction(tx)


def parse_braintree_webhook(bt_signature: str, bt_payload: str):
    """Verify and parse a Braintree Sandbox webhook notification using SDK signature validation."""
    gateway, _ = get_braintree_gateway()
    try:
        return gateway.webhook_notification.parse(bt_signature, bt_payload)
    except braintree.exceptions.InvalidSignatureError as exc:
        raise BraintreeSignatureError("Invalid Braintree webhook signature.") from exc
    except Exception as exc:
        raise BraintreeSignatureError(f"Invalid Braintree webhook payload: {exc}") from exc
