"""python manage.py seed_demo            # load showcase data (photos, projects, reviews, enquiries, team)
python manage.py seed_demo --reset    # delete existing demo data first, then load fresh
"""

import time

from django.core.management.base import BaseCommand, CommandError

from apps.demo import services


class Command(BaseCommand):
    help = "Load dummy showcase data across the whole site. Remove it with: python manage.py delete_demo"

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete existing demo data before loading")

    def handle(self, *args, **opts):
        if opts["reset"] and services.is_loaded():
            self.stdout.write("Removing previous demo data…")
            services.clear_demo()
        t0 = time.time()
        try:
            result = services.load_demo(log=lambda m: self.stdout.write(f"  - {m}"))
        except services.DemoAlreadyLoaded as exc:
            raise CommandError(f"{exc} Run `python manage.py delete_demo` or use --reset.")
        self.stdout.write(self.style.SUCCESS(f"Demo data loaded in {time.time() - t0:.0f}s:"))
        for name, n in result["created"].items():
            self.stdout.write(f"    {n:>4}  {name}")
        self.stdout.write(f"    {result['changed_fields']:>4}  fields filled on existing content (restored on delete)")
        self.stdout.write(self.style.WARNING(f"Demo team logins use the password: {services.DEMO_PASSWORD}"))
