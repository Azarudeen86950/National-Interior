from django.core.management.base import BaseCommand

from apps.website import instagram


class Command(BaseCommand):
    help = "Pull the latest reels from the connected Instagram account (and renew its token). Safe to run from cron."

    def handle(self, *args, **opts):
        result = instagram.sync(force=True)
        if not result["connected"]:
            self.stdout.write("Instagram isn't connected. Paste an access token in Admin → Website → Instagram reels.")
        elif result["last_error"]:
            self.stderr.write(f"Instagram sync failed: {result['last_error']}")
        else:
            self.stdout.write(f"Synced {result['synced_reels']} reels from @{result['username']}.")
