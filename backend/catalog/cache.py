"""
Lightweight versioned cache helpers for read-heavy PcLoom catalog data.
Automatically invalidated via Django signals when Category, SpecDefinition,
or Product records change.
"""

from django.conf import settings
from django.core.cache import cache

from .models import Category, Product, SpecDefinition

CATALOG_VERSION_KEY = "pcloom:catalog:version"
DEFAULT_CATALOG_TTL = 120


def get_catalog_version() -> int:
    version = cache.get(CATALOG_VERSION_KEY)
    if version is None:
        cache.set(CATALOG_VERSION_KEY, 1, None)
        return 1
    return int(version)


def invalidate_catalog_cache(**kwargs) -> None:
    """Bump catalog cache version whenever catalog tables are modified."""
    try:
        cache.incr(CATALOG_VERSION_KEY)
    except ValueError:
        cache.set(CATALOG_VERSION_KEY, 2, None)


def catalog_cache_key(prefix: str, suffix: str = "") -> str:
    """Build a version- and currency-rate-scoped cache key."""
    rate = str(getattr(settings, "USD_TO_INR_RATE", "85"))
    ver = get_catalog_version()
    return f"pcloom:{prefix}:v{ver}:inr{rate}:{suffix}"


def get_category_id_map() -> dict:
    """Return cached lowercase {id/slug: category_id} map without loading SpecDefinitions."""
    key = catalog_cache_key("cat_id_map")
    cached = cache.get(key)
    if cached is not None:
        return cached

    by_key = {}
    for cat_id, slug in Category.objects.values_list("id", "slug"):
        by_key[cat_id.lower()] = cat_id
        by_key[slug.lower()] = cat_id
    cache.set(key, by_key, timeout=300)
    return by_key


def get_spec_defs_for_category(category_id: str) -> list:
    """Return cached SpecDefinition dicts for a single category."""
    key = catalog_cache_key("spec_defs", category_id)
    cached = cache.get(key)
    if cached is not None:
        return cached

    defs = list(
        SpecDefinition.objects.filter(category_id=category_id).values(
            "key", "label", "unit", "data_type", "higher_is_better"
        )
    )
    cache.set(key, defs, timeout=300)
    return defs


def get_active_products_for_recommender():
    """Return cached active products with minimal columns for build recommendation."""
    key = catalog_cache_key("recommender_products")
    cached = cache.get(key)
    if cached is not None:
        return cached

    products = list(
        Product.objects.filter(is_active=True)
        .only("id", "category_id", "name", "brand", "price", "image_url", "specs")
        .order_by("price")
    )
    cache.set(key, products, timeout=DEFAULT_CATALOG_TTL)
    return products
