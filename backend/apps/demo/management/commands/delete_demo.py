"""python manage.py delete_demo   — removes all dummy showcase data and restores the original content."""

from django.core.management.base import BaseCommand

from apps.demo import services


class Command(BaseCommand):
    help = "Delete all demo data loaded by seed_demo and restore the content it changed."

    def handle(self, *args, **opts):
        if not services.is_loaded():
            self.stdout.write("No demo data is loaded. Nothing to delete.")
            return
        result = services.clear_demo()
        self.stdout.write(
            self.style.SUCCESS(f"Demo data deleted: {result['deleted']} rows removed, {result['restored']} original values restored.")
        )
