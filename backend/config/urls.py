from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.contrib.sitemaps.views import sitemap
from django.urls import include, path
from django.views.decorators.cache import cache_page
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from apps.website.sitemaps import SITEMAPS, robots_txt

api_v1 = [
    path("", include("apps.accounts.urls")),
    path("", include("apps.website.urls")),
    path("", include("apps.crm.urls")),
    path("", include("apps.analytics.urls")),
    path("", include("apps.quotations.urls")),
    path("", include("apps.billing.urls")),
]

urlpatterns = [
    # Django's own admin is kept for emergency superuser use; the business admin is the React app at /admin.
    path("django-admin/", admin.site.urls),
    path("api/v1/", include(api_v1)),
    # For search engines. The web server must send these two paths to Django (Vite does in development).
    path("sitemap.xml", cache_page(60 * 15)(sitemap), {"sitemaps": SITEMAPS}, name="sitemap"),
    path("robots.txt", robots_txt, name="robots"),
]

if settings.DEBUG:
    # Development only: the OpenAPI schema maps every admin endpoint, so it isn't published in production.
    urlpatterns += [
        path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
        path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="api-docs"),
    ]
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
