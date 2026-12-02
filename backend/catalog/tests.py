from decimal import Decimal
from pathlib import Path
from django.test import SimpleTestCase, TestCase, override_settings
from django.urls import reverse
from django.core.management import call_command
from rest_framework.test import APIClient
from rest_framework import status

from config.settings import build_database_config
from catalog.models import Product
from catalog.pricing import convert_usd_to_inr, get_product_inr_price, inr_to_paise


class CatalogAPITests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_catalog", verbosity=0)

    def setUp(self):
        self.client = APIClient()

    def test_category_list(self):
        """GET /api/catalog/categories/ returns all 8 categories with spec schemas."""
        url = reverse("catalog:category-list")
        response = self.client.get(url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 8)
        # Verify nested spec_definitions are present
        cpu_cat = next(c for c in response.data if c["id"] == "cpu")
        self.assertGreater(len(cpu_cat["spec_definitions"]), 0)

    def test_product_list_unfiltered(self):
        """GET /api/catalog/products/ returns paginated products."""
        url = reverse("catalog:product-list")
        response = self.client.get(url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("results", response.data)
        self.assertEqual(response.data["count"], 80)

    def test_product_list_filtered_by_category(self):
        """GET /api/catalog/products/?category=gpu returns 10 GPUs."""
        url = reverse("catalog:product-list")
        response = self.client.get(url, {"category": "gpu"})

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 10)
        for item in response.data["results"]:
            self.assertEqual(item["category_id"], "gpu")

    def test_product_list_filtered_by_brand_and_search(self):
        """Filter by brand and search text query."""
        url = reverse("catalog:product-list")
        response = self.client.get(url, {"brand": "AMD", "q": "Ryzen"})

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreater(response.data["count"], 0)
        for item in response.data["results"]:
            self.assertEqual(item["brand"], "AMD")

    def test_product_detail(self):
        """GET /api/catalog/products/<id>/ returns single product with full specs."""
        url = reverse("catalog:product-detail", kwargs={"id": "cpu-01"})
        response = self.client.get(url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["id"], "cpu-01")
        self.assertEqual(response.data["name"], "Ryzen 5 5600X")
        self.assertEqual(response.data["specs"]["socket"], "AM4")

    def test_compare_products_side_by_side(self):
        """GET /api/catalog/compare/?ids=cpu-01,cpu-02 returns aligned specs matrix."""
        url = reverse("catalog:product-compare")
        response = self.client.get(url, {"ids": "cpu-01,cpu-02"})

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["products"]), 2)
        self.assertEqual(response.data["category"]["id"], "cpu")

        # Check specs matrix
        matrix = {item["key"]: item for item in response.data["specs_matrix"]}
        self.assertIn("cores", matrix)
        self.assertEqual(matrix["cores"]["values"]["cpu-01"], 6)
        self.assertEqual(matrix["cores"]["values"]["cpu-02"], 8)
        # Since cores has higher_is_better=True, cpu-02 (8 cores) should be best
        self.assertEqual(matrix["cores"]["best_product_id"], "cpu-02")
        self.assertTrue(matrix["cores"]["is_different"])

    def test_compare_different_categories_rejected(self):
        """Comparing CPU and Motherboard should fail with 400 Bad Request."""
        url = reverse("catalog:product-compare")
        response = self.client.get(url, {"ids": "cpu-01,mb-01"})

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("error", response.data)

    def test_centralized_pricing_utility_and_api_inr_fields(self):
        """Catalog API and centralized pricing helper convert USD -> INR consistently."""
        product = Product.objects.get(id="cpu-01")  # $134.99
        expected_inr = convert_usd_to_inr(product.price)  # 134.99 * 85 = 11474.15 -> 11474.00
        self.assertEqual(expected_inr, Decimal("11474.00"))
        self.assertEqual(get_product_inr_price(product), Decimal("11474.00"))
        self.assertEqual(inr_to_paise(expected_inr), 1147400)

        url = reverse("catalog:product-detail", kwargs={"id": "cpu-01"})
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["price"], "134.99")
        self.assertEqual(response.data["price_inr"], 11474)

    @override_settings(USD_TO_INR_RATE=Decimal("90"))
    def test_exchange_rate_is_configurable_via_settings(self):
        """Pricing conversion respects USD_TO_INR_RATE setting without magnitude thresholds."""
        self.assertEqual(convert_usd_to_inr(Decimal("100.00")), Decimal("9000.00"))
        self.assertEqual(convert_usd_to_inr(Decimal("2500.00")), Decimal("225000.00"))


class DatabaseConfigurationTests(SimpleTestCase):
    def test_database_url_postgresql_parsing(self):
        cfg = build_database_config(
            base_dir=Path("/tmp/pc"),
            env={
                "DATABASE_URL": "postgresql://pcloom_user:p%40ss%23word@db.example.com:5433/pcloom_prod?sslmode=require",
                "DB_CONN_MAX_AGE": "300",
            },
        )
        self.assertEqual(cfg["ENGINE"], "django.db.backends.postgresql")
        self.assertEqual(cfg["NAME"], "pcloom_prod")
        self.assertEqual(cfg["USER"], "pcloom_user")
        self.assertEqual(cfg["PASSWORD"], "p@ss#word")
        self.assertEqual(cfg["HOST"], "db.example.com")
        self.assertEqual(cfg["PORT"], "5433")
        self.assertEqual(cfg["CONN_MAX_AGE"], 300)
        self.assertTrue(cfg["CONN_HEALTH_CHECKS"])
        self.assertEqual(cfg["OPTIONS"], {"sslmode": "require"})

    def test_explicit_postgresql_env_vars(self):
        cfg = build_database_config(
            base_dir=Path("/tmp/pc"),
            env={
                "DB_ENGINE": "postgresql",
                "DB_NAME": "pcloom_db",
                "DB_USER": "postgres",
                "DB_PASSWORD": "secret",
                "DB_HOST": "pg.internal",
                "DB_PORT": "5432",
                "DB_SSLMODE": "verify-full",
            },
        )
        self.assertEqual(cfg["ENGINE"], "django.db.backends.postgresql")
        self.assertEqual(cfg["NAME"], "pcloom_db")
        self.assertEqual(cfg["HOST"], "pg.internal")
        self.assertEqual(cfg["OPTIONS"], {"sslmode": "verify-full"})

    def test_sqlite_default_fallback(self):
        cfg = build_database_config(base_dir=Path("/tmp/pc"), env={})
        self.assertEqual(cfg["ENGINE"], "django.db.backends.sqlite3")
        self.assertEqual(cfg["NAME"], Path("/tmp/pc") / "db.sqlite3")

    def test_health_check_endpoint(self):
        res = self.client.get("/api/health/")
        self.assertEqual(res.status_code, 200)
        payload = res.json()
        self.assertEqual(payload["status"], "ok")
        self.assertIn(payload["database"], ("sqlite3", "postgresql"))
