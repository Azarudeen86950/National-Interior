import os

from django.core.wsgi import get_wsgi_application

from config.settings import settings_module  # noqa: E402

os.environ["DJANGO_SETTINGS_MODULE"] = settings_module("config.settings.prod")
application = get_wsgi_application()
