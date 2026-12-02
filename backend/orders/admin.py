from django.contrib import admin
from .models import Order, OrderItem, WebhookEvent


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = (
        "product",
        "product_name_snapshot",
        "category_snapshot",
        "usd_price_snapshot",
        "unit_price_snapshot",
        "quantity",
        "line_total",
    )
    can_delete = False


class WebhookEventInline(admin.TabularInline):
    model = WebhookEvent
    extra = 0
    readonly_fields = (
        "event_id",
        "event_type",
        "gateway_transaction_id",
        "processing_status",
        "notes",
        "received_at",
    )
    can_delete = False


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        "order_number",
        "user",
        "customer_name",
        "total_amount",
        "gateway_charge_amount",
        "gateway_charge_currency",
        "order_status",
        "payment_status",
        "braintree_transaction_id",
        "created_at",
    )
    list_filter = (
        "gateway_provider",
        "order_status",
        "payment_status",
        "gateway_charge_currency",
        "is_demo_order",
        "created_at",
    )
    search_fields = (
        "order_number",
        "user__email",
        "customer_name",
        "email",
        "braintree_transaction_id",
    )
    readonly_fields = (
        "id",
        "order_number",
        "gateway_provider",
        "subtotal",
        "total_amount",
        "amount_paise",
        "exchange_rate_snapshot",
        "gateway_charge_amount",
        "gateway_charge_currency",
        "braintree_transaction_id",
        "payment_method_type",
        "card_type",
        "card_last4",
        "processor_response_code",
        "processor_response_text",
        "created_at",
        "updated_at",
        "paid_at",
    )
    inlines = [OrderItemInline, WebhookEventInline]


@admin.register(WebhookEvent)
class WebhookEventAdmin(admin.ModelAdmin):
    list_display = (
        "event_id",
        "event_type",
        "order",
        "gateway_transaction_id",
        "processing_status",
        "received_at",
    )
    list_filter = ("event_type", "processing_status", "received_at")
    search_fields = ("event_id", "gateway_transaction_id", "order__order_number")
    readonly_fields = (
        "event_id",
        "event_type",
        "order",
        "gateway_transaction_id",
        "processing_status",
        "notes",
        "received_at",
    )
