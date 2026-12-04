from django.apps import AppConfig


class CatalogConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'catalog'

    def ready(self):
        from django.db.models.signals import post_delete, post_save
        from .cache import invalidate_catalog_cache
        from .models import Category, Product, SpecDefinition

        for model in (Category, SpecDefinition, Product):
            post_save.connect(invalidate_catalog_cache, sender=model, dispatch_uid=f"invalidate_save_{model.__name__}")
            post_delete.connect(invalidate_catalog_cache, sender=model, dispatch_uid=f"invalidate_delete_{model.__name__}")
