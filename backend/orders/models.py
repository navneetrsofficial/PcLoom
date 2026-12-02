import secrets
import uuid
from decimal import Decimal

from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone

from catalog.models import Product


def generate_order_number() -> str:
    """Generate a unique human-readable PcLoom order reference."""
    date_part = timezone.now().strftime("%Y%m%d")
    random_part = secrets.token_hex(3).upper()
    return f"PCL-{date_part}-{random_part}"


class Order(models.Model):
    """Customer PC component order backed by Braintree Sandbox (PayPal)."""

    STATUS_PENDING = "PENDING"
    STATUS_PAID = "PAID"
    STATUS_FAILED = "FAILED"
    STATUS_CANCELLED = "CANCELLED"

    ORDER_STATUS_CHOICES = [
        (STATUS_PENDING, "Pending"),
        (STATUS_PAID, "Paid"),
        (STATUS_FAILED, "Failed"),
        (STATUS_CANCELLED, "Cancelled"),
    ]

    PAYMENT_PENDING = "PENDING"
    PAYMENT_CREATED = "CREATED"
    PAYMENT_AUTHORIZED = "AUTHORIZED"
    PAYMENT_SUBMITTED = "SUBMITTED_FOR_SETTLEMENT"
    PAYMENT_SETTLED = "SETTLED"
    PAYMENT_CAPTURED = "CAPTURED"
    PAYMENT_FAILED = "FAILED"
    PAYMENT_CANCELLED = "CANCELLED"

    PAYMENT_STATUS_CHOICES = [
        (PAYMENT_PENDING, "Pending"),
        (PAYMENT_CREATED, "Order Initialized"),
        (PAYMENT_AUTHORIZED, "Authorized (Awaiting Settlement)"),
        (PAYMENT_SUBMITTED, "Submitted for Settlement"),
        (PAYMENT_SETTLED, "Settled"),
        (PAYMENT_CAPTURED, "Captured"),
        (PAYMENT_FAILED, "Failed"),
        (PAYMENT_CANCELLED, "Cancelled"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order_number = models.CharField(
        max_length=32, unique=True, default=generate_order_number, db_index=True
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="orders",
    )

    # Customer & Delivery details
    customer_name = models.CharField(max_length=150)
    email = models.EmailField()
    phone = models.CharField(max_length=30)
    address_line = models.CharField(max_length=500)
    city = models.CharField(max_length=100)
    state = models.CharField(max_length=100)
    postal_code = models.CharField(max_length=20)

    # Authoritative Financial totals (INR display + gateway charge amount)
    subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    total_amount = models.DecimalField(max_digits=12, decimal_places=2)
    amount_paise = models.PositiveBigIntegerField()
    currency = models.CharField(max_length=10, default="INR")
    exchange_rate_snapshot = models.DecimalField(
        max_digits=10, decimal_places=4, default=Decimal("85.0000")
    )
    gateway_charge_amount = models.DecimalField(
        max_digits=12, decimal_places=2, default=Decimal("0.00")
    )
    gateway_charge_currency = models.CharField(max_length=10, default="USD")

    # Order & Payment tracking
    gateway_provider = models.CharField(max_length=32, default="braintree")
    order_status = models.CharField(
        max_length=20,
        choices=ORDER_STATUS_CHOICES,
        default=STATUS_PENDING,
        db_index=True,
    )
    payment_status = models.CharField(
        max_length=32,
        choices=PAYMENT_STATUS_CHOICES,
        default=PAYMENT_PENDING,
    )
    braintree_transaction_id = models.CharField(
        max_length=100, unique=True, null=True, blank=True, db_index=True
    )
    payment_method_type = models.CharField(max_length=50, blank=True)
    card_type = models.CharField(max_length=50, blank=True)
    card_last4 = models.CharField(max_length=8, blank=True)
    processor_response_code = models.CharField(max_length=32, blank=True)
    processor_response_text = models.CharField(max_length=255, blank=True)
    razorpay_order_id = models.CharField(
        max_length=100, unique=True, null=True, blank=True, db_index=True
    )
    razorpay_payment_id = models.CharField(
        max_length=100, null=True, blank=True, db_index=True
    )
    razorpay_signature = models.CharField(max_length=255, blank=True)
    failure_reason = models.TextField(blank=True)
    is_demo_order = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(subtotal__gt=0),
                name="order_subtotal_positive",
            ),
            models.CheckConstraint(
                condition=Q(total_amount__gt=0),
                name="order_total_positive",
            ),
            models.CheckConstraint(
                condition=Q(amount_paise__gt=0),
                name="order_amount_paise_positive",
            ),
        ]

    def __str__(self):
        return f"{self.order_number} ({self.order_status}) - ₹{self.total_amount}"


class OrderItem(models.Model):
    """Immutable snapshot of each purchased component at checkout time."""

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(
        Product, on_delete=models.PROTECT, related_name="order_items"
    )
    product_name_snapshot = models.CharField(max_length=255)
    category_snapshot = models.CharField(max_length=100)
    usd_price_snapshot = models.DecimalField(max_digits=10, decimal_places=2)
    unit_price_snapshot = models.DecimalField(max_digits=12, decimal_places=2)
    quantity = models.PositiveIntegerField(default=1)
    line_total = models.DecimalField(max_digits=12, decimal_places=2)

    class Meta:
        unique_together = ("order", "product")
        ordering = ["id"]
        constraints = [
            models.CheckConstraint(
                condition=Q(quantity__gte=1),
                name="order_item_quantity_gte_1",
            ),
            models.CheckConstraint(
                condition=Q(unit_price_snapshot__gt=0),
                name="order_item_unit_price_positive",
            ),
            models.CheckConstraint(
                condition=Q(line_total__gt=0),
                name="order_item_line_total_positive",
            ),
        ]

    def __str__(self):
        return f"{self.order.order_number} - {self.product_name_snapshot} x{self.quantity}"


class WebhookEvent(models.Model):
    """Idempotency and audit ledger for verified gateway webhook deliveries."""

    STATUS_PROCESSED = "PROCESSED"
    STATUS_IGNORED = "IGNORED"
    STATUS_FAILED = "FAILED"

    PROCESSING_STATUS_CHOICES = [
        (STATUS_PROCESSED, "Processed"),
        (STATUS_IGNORED, "Ignored"),
        (STATUS_FAILED, "Failed"),
    ]

    event_id = models.CharField(max_length=120, unique=True, db_index=True)
    event_type = models.CharField(max_length=100, db_index=True)
    order = models.ForeignKey(
        Order,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="webhook_events",
    )
    gateway_transaction_id = models.CharField(max_length=100, blank=True, db_index=True)
    razorpay_order_id = models.CharField(max_length=100, blank=True, db_index=True)
    razorpay_payment_id = models.CharField(max_length=100, blank=True, db_index=True)
    processing_status = models.CharField(
        max_length=32,
        choices=PROCESSING_STATUS_CHOICES,
        default=STATUS_PROCESSED,
    )
    notes = models.TextField(blank=True)
    received_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-received_at"]

    def __str__(self):
        return f"{self.event_type} [{self.event_id}] ({self.processing_status})"
