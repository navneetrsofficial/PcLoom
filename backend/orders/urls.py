from django.urls import path
from .views import (
    BraintreeClientTokenView,
    BraintreeWebhookView,
    CheckoutCreateView,
    OrderDetailView,
    OrderListView,
    VerifyPaymentView,
)

app_name = "orders"

urlpatterns = [
    path("client-token/", BraintreeClientTokenView.as_view(), name="order-client-token"),
    path("checkout/", CheckoutCreateView.as_view(), name="order-checkout"),
    path("verify-payment/", VerifyPaymentView.as_view(), name="order-verify-payment"),
    path("webhook/", BraintreeWebhookView.as_view(), name="order-webhook"),
    path("", OrderListView.as_view(), name="order-list"),
    path("<uuid:id>/", OrderDetailView.as_view(), name="order-detail"),
]
