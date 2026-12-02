import re
from rest_framework import serializers
from .models import Order, OrderItem

DEMO_ORDER_NOTICE = (
    "DEMO ORDER — Braintree Sandbox (PayPal). "
    "No real payment was collected and no physical products will be shipped."
)


class CheckoutItemInputSerializer(serializers.Serializer):
    product_id = serializers.CharField(max_length=50, required=True)
    quantity = serializers.IntegerField(min_value=1, max_value=20, default=1)

    def validate_product_id(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Product ID cannot be blank.")
        return cleaned


class CheckoutRequestSerializer(serializers.Serializer):
    customer_name = serializers.CharField(max_length=150, required=True)
    email = serializers.EmailField(required=True)
    phone = serializers.CharField(max_length=30, required=True)
    address_line = serializers.CharField(max_length=500, required=True)
    city = serializers.CharField(max_length=100, required=True)
    state = serializers.CharField(max_length=100, required=True)
    postal_code = serializers.CharField(max_length=20, required=True)
    items = CheckoutItemInputSerializer(many=True, allow_empty=False, required=True)

    def validate_customer_name(self, value):
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError("Customer name must be at least 2 characters.")
        return cleaned

    def validate_phone(self, value):
        cleaned = value.strip()
        digits = re.sub(r"\D", "", cleaned)
        if len(digits) < 7 or len(digits) > 15:
            raise serializers.ValidationError(
                "Please enter a valid phone number (7 to 15 digits)."
            )
        return cleaned

    def validate_address_line(self, value):
        cleaned = value.strip()
        if len(cleaned) < 5:
            raise serializers.ValidationError(
                "Delivery address must be at least 5 characters."
            )
        return cleaned

    def validate_city(self, value):
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError("City is required.")
        return cleaned

    def validate_state(self, value):
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise serializers.ValidationError("State is required.")
        return cleaned

    def validate_postal_code(self, value):
        cleaned = value.strip()
        if not re.match(r"^[A-Za-z0-9\-\s]{4,10}$", cleaned):
            raise serializers.ValidationError("Please enter a valid postal code.")
        return cleaned


class VerifyPaymentRequestSerializer(serializers.Serializer):
    OUTCOME_VERIFY = "verify"
    OUTCOME_FAILED = "failed"
    OUTCOME_CANCELLED = "cancelled"

    order_id = serializers.UUIDField(required=True)
    payment_method_nonce = serializers.CharField(
        max_length=255, required=False, allow_blank=True, default=""
    )
    outcome = serializers.ChoiceField(
        choices=[OUTCOME_VERIFY, OUTCOME_FAILED, OUTCOME_CANCELLED],
        required=False,
        default=OUTCOME_VERIFY,
    )
    failure_reason = serializers.CharField(
        max_length=500, required=False, allow_blank=True, default=""
    )

    def validate(self, attrs):
        outcome = attrs.get("outcome", self.OUTCOME_VERIFY)
        nonce = (attrs.get("payment_method_nonce") or "").strip()
        attrs["payment_method_nonce"] = nonce

        if outcome == self.OUTCOME_VERIFY and not nonce:
            raise serializers.ValidationError(
                {"payment_method_nonce": "Braintree payment method nonce is required."}
            )
        return attrs


class OrderItemSerializer(serializers.ModelSerializer):
    product_id = serializers.CharField(source="product.id", read_only=True)

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product_id",
            "product_name_snapshot",
            "category_snapshot",
            "usd_price_snapshot",
            "unit_price_snapshot",
            "quantity",
            "line_total",
        ]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    item_count = serializers.SerializerMethodField()
    items_summary = serializers.SerializerMethodField()
    demo_notice = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "customer_name",
            "email",
            "phone",
            "address_line",
            "city",
            "state",
            "postal_code",
            "subtotal",
            "total_amount",
            "amount_paise",
            "currency",
            "exchange_rate_snapshot",
            "gateway_provider",
            "gateway_charge_amount",
            "gateway_charge_currency",
            "order_status",
            "payment_status",
            "braintree_transaction_id",
            "payment_method_type",
            "card_type",
            "card_last4",
            "processor_response_code",
            "processor_response_text",
            "failure_reason",
            "is_demo_order",
            "demo_notice",
            "item_count",
            "items_summary",
            "items",
            "created_at",
            "updated_at",
            "paid_at",
        ]

    def get_item_count(self, obj):
        return sum(item.quantity for item in obj.items.all())

    def get_items_summary(self, obj):
        parts = []
        for item in obj.items.all():
            parts.append(
                f"{item.product_name_snapshot} (x{item.quantity})"
                if item.quantity > 1
                else item.product_name_snapshot
            )
        return " • ".join(parts)

    def get_demo_notice(self, obj):
        return DEMO_ORDER_NOTICE
