"""
Django settings for PcLoom project.
"""

import importlib.util
import os
import sys
from datetime import timedelta
from decimal import Decimal
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse
from dotenv import load_dotenv

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent

# Load environment variables from .env
load_dotenv(BASE_DIR / ".env")

# Core Settings
SECRET_KEY = os.getenv("SECRET_KEY", "django-insecure-dev-pcloom-key")
DEBUG = os.getenv("DEBUG", "True").lower() in ("true", "1", "yes")

allowed_hosts_str = os.getenv("ALLOWED_HOSTS", "localhost,127.0.0.1")
ALLOWED_HOSTS = [h.strip() for h in allowed_hosts_str.split(",") if h.strip()]
for _platform_host in (
    os.getenv("RENDER_EXTERNAL_HOSTNAME", "").strip(),
    os.getenv("RAILWAY_PUBLIC_DOMAIN", "").strip(),
):
    if _platform_host and _platform_host not in ALLOWED_HOSTS:
        ALLOWED_HOSTS.append(_platform_host)

if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    USE_X_FORWARDED_HOST = True

# Application definition
_RUNNING_TESTS = "test" in sys.argv or "pytest" in sys.modules
ENABLE_SILK = (
    DEBUG
    and not _RUNNING_TESTS
    and importlib.util.find_spec("silk") is not None
    and os.getenv("ENABLE_SILK", "True").lower() in ("true", "1", "yes")
)

INSTALLED_APPS = [
    # Django core
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Third-party apps
    "rest_framework",
    "rest_framework_simplejwt",
    "corsheaders",
    "drf_spectacular",
    # Local modular apps
    "accounts",
    "catalog",
    "builds",
    "orders",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.gzip.GZipMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

if ENABLE_SILK:
    INSTALLED_APPS.append("silk")
    MIDDLEWARE.insert(2, "silk.middleware.SilkyMiddleware")

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

# Custom User Model
AUTH_USER_MODEL = "accounts.User"

def build_database_config(base_dir: Path = BASE_DIR, env=None) -> dict:
    """
    Build Django DATABASES['default'] configuration.

    Priority:
    1. DATABASE_URL (postgres:// or postgresql://), commonly provided by managed PostgreSQL hosts.
    2. Explicit DB_ENGINE=postgresql / postgres / psycopg2 with DB_* variables.
    3. Local SQLite fallback for zero-setup development and tests.
    """
    environ = env if env is not None else os.environ
    database_url = (environ.get("DATABASE_URL") or "").strip()
    db_engine = (environ.get("DB_ENGINE") or "sqlite3").strip().lower()
    conn_max_age = int((environ.get("DB_CONN_MAX_AGE") or "600").strip())

    if database_url:
        parsed = urlparse(database_url)
        scheme = parsed.scheme.lower()
        if scheme in ("postgres", "postgresql", "pgsql", "psycopg2"):
            query_params = parse_qs(parsed.query)
            sslmode = (
                (query_params.get("sslmode") or [None])[0]
                or (environ.get("DB_SSLMODE") or "").strip()
            )
            config = {
                "ENGINE": "django.db.backends.postgresql",
                "NAME": parsed.path.lstrip("/"),
                "USER": unquote(parsed.username or ""),
                "PASSWORD": unquote(parsed.password or ""),
                "HOST": parsed.hostname or "localhost",
                "PORT": str(parsed.port or 5432),
                "CONN_MAX_AGE": conn_max_age,
                "CONN_HEALTH_CHECKS": True,
            }
            if sslmode:
                config["OPTIONS"] = {"sslmode": sslmode}
            return config

    if db_engine in ("postgres", "postgresql", "psycopg2"):
        sslmode = (environ.get("DB_SSLMODE") or "").strip()
        config = {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": environ.get("DB_NAME", "pcloom_db"),
            "USER": environ.get("DB_USER", "postgres"),
            "PASSWORD": environ.get("DB_PASSWORD", "postgres"),
            "HOST": environ.get("DB_HOST", "localhost"),
            "PORT": environ.get("DB_PORT", "5432"),
            "CONN_MAX_AGE": conn_max_age,
            "CONN_HEALTH_CHECKS": True,
        }
        if sslmode:
            config["OPTIONS"] = {"sslmode": sslmode}
        return config

    return {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": base_dir / "db.sqlite3",
    }


DATABASES = {"default": build_database_config()}

# Password validation
AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.CommonPasswordValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.NumericPasswordValidator",
    },
]

# Internationalization
LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

# Static & Media files
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

MEDIA_URL = "media/"
MEDIA_ROOT = BASE_DIR / "media"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# In-memory cache for read-heavy catalog metadata and queries
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "pcloom-default-cache",
        "TIMEOUT": 300,
    }
}

# Django REST Framework
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 20,
}

# SimpleJWT Settings
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=60),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": True,
    "AUTH_HEADER_TYPES": ("Bearer",),
}

# OpenAPI & Swagger (drf-spectacular)
SPECTACULAR_SETTINGS = {
    "TITLE": "PcLoom API",
    "DESCRIPTION": "PcLoom PC build configurator with rule-based compatibility engine, smart recommender, and atomic inventory reservation",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "COMPONENT_SPLIT_REQUEST": True,
}

# CORS & CSRF configuration
_frontend_url = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")
_cors_extra = [
    origin.strip().rstrip("/")
    for origin in os.getenv("CORS_ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]
CORS_ALLOWED_ORIGINS = list(dict.fromkeys([_frontend_url, *_cors_extra]))
CORS_ALLOW_CREDENTIALS = True

_csrf_env = [
    origin.strip().rstrip("/")
    for origin in os.getenv("CSRF_TRUSTED_ORIGINS", "").split(",")
    if origin.strip()
]
for _platform_host in (
    os.getenv("RENDER_EXTERNAL_HOSTNAME", "").strip(),
    os.getenv("RAILWAY_PUBLIC_DOMAIN", "").strip(),
):
    if _platform_host:
        _csrf_env.append(f"https://{_platform_host}")
if _csrf_env:
    CSRF_TRUSTED_ORIGINS = list(dict.fromkeys(_csrf_env))

# Store & Pricing settings
STORE_NAME = os.getenv("STORE_NAME", "PcLoom")
USD_TO_INR_RATE = Decimal(os.getenv("USD_TO_INR_RATE", "85"))
RESERVATION_TTL_MINUTES = int(os.getenv("RESERVATION_TTL_MINUTES", "15"))

# Braintree Sandbox credentials (PayPal)
BRAINTREE_ENV = os.getenv("BRAINTREE_ENV", "sandbox")
BRAINTREE_MERCHANT_ID = os.getenv("BRAINTREE_MERCHANT_ID", "")
BRAINTREE_PUBLIC_KEY = os.getenv("BRAINTREE_PUBLIC_KEY", "")
BRAINTREE_PRIVATE_KEY = os.getenv("BRAINTREE_PRIVATE_KEY", "")
BRAINTREE_MERCHANT_ACCOUNT_ID = os.getenv("BRAINTREE_MERCHANT_ACCOUNT_ID", "")
BRAINTREE_CHARGE_CURRENCY = os.getenv("BRAINTREE_CHARGE_CURRENCY", "USD")
