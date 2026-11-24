from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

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
]

if settings.DEBUG:
    # Development only: the OpenAPI schema maps every admin endpoint, so it isn't published in production.
    urlpatterns += [
        path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
        path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="api-docs"),
    ]
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
