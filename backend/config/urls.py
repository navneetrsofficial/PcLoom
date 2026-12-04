"""
URL configuration for PcLoom project.
"""

from django.conf import settings
from django.contrib import admin
from django.db import DatabaseError, connection
from django.http import JsonResponse
from django.urls import include, path
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)


def health_check(request):
    """Lightweight readiness probe verifying database connectivity without exposing secrets."""
    engine = connection.settings_dict.get("ENGINE", "").split(".")[-1] or "unknown"
    try:
        connection.ensure_connection()
    except DatabaseError:
        return JsonResponse({"status": "error", "database": engine}, status=503)
    return JsonResponse({"status": "ok", "database": engine}, status=200)


urlpatterns = [
    # Health check
    path("api/health/", health_check, name="health-check"),
    # Django Admin
    path("admin/", admin.site.urls),
    # API Documentation (Swagger & Redoc)
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="schema"),
        name="swagger-ui",
    ),
    path(
        "api/redoc/",
        SpectacularRedocView.as_view(url_name="schema"),
        name="redoc",
    ),
    # API Routes
    path("api/auth/", include("accounts.urls", namespace="accounts")),
    path("api/catalog/", include("catalog.urls", namespace="catalog")),
    path("api/builds/", include("builds.urls", namespace="builds")),
    path("api/orders/", include("orders.urls", namespace="orders")),
]

if getattr(settings, "ENABLE_SILK", False):
    urlpatterns.append(path("silk/", include("silk.urls", namespace="silk")))
