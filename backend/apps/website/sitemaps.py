"""sitemap.xml and robots.txt for search engines.

URLs are absolute. They use SITE_URL (e.g. https://nationalinterior.in) when it is set in .env, otherwise
the domain the request came in on. Only published services and projects are listed, so hiding an item
in the admin also drops it from the sitemap.
"""

from urllib.parse import urlsplit

from django.conf import settings
from django.contrib.sitemaps import Sitemap
from django.http import HttpResponse
from django.views.decorators.cache import cache_page

from .models import LegalPage, Project, Service


class _SiteSitemap(Sitemap):
    def _configured(self):
        return urlsplit(settings.SITE_URL) if settings.SITE_URL else None

    def get_protocol(self, protocol=None):
        configured = self._configured()
        return configured.scheme if configured else super().get_protocol(protocol)

    def get_domain(self, site=None):
        configured = self._configured()
        return configured.netloc if configured else super().get_domain(site)


class StaticPagesSitemap(_SiteSitemap):
    # (path, priority, changefreq). These match the website's routes in frontend/src/main.jsx.
    pages = [
        ("/", 1.0, "weekly"),
        ("/services", 0.9, "weekly"),
        ("/projects", 0.9, "weekly"),
        ("/about", 0.7, "monthly"),
        ("/contact", 0.8, "monthly"),
    ]

    def items(self):
        return self.pages

    def location(self, item):
        return item[0]

    def priority(self, item):
        return item[1]

    def changefreq(self, item):
        return item[2]


class ServiceSitemap(_SiteSitemap):
    priority = 0.8
    changefreq = "monthly"

    def items(self):
        return Service.objects.filter(is_published=True).order_by("order", "id")

    def location(self, obj):
        return f"/services/{obj.slug}"

    def lastmod(self, obj):
        return obj.updated_at


class ProjectSitemap(_SiteSitemap):
    priority = 0.7
    changefreq = "monthly"

    def items(self):
        return Project.objects.filter(is_published=True).order_by("order", "id")

    def location(self, obj):
        return f"/projects/{obj.slug}"

    def lastmod(self, obj):
        return obj.updated_at


class LegalSitemap(_SiteSitemap):
    priority = 0.2
    changefreq = "yearly"

    def items(self):
        return LegalPage.objects.order_by("slug")

    def location(self, obj):
        return f"/{obj.slug}"

    def lastmod(self, obj):
        return obj.updated_at


SITEMAPS = {
    "pages": StaticPagesSitemap,
    "services": ServiceSitemap,
    "projects": ProjectSitemap,
    "legal": LegalSitemap,
}


@cache_page(60 * 15)
def robots_txt(request):
    base = settings.SITE_URL.rstrip("/") if settings.SITE_URL else f"{request.scheme}://{request.get_host()}"
    lines = [
        "User-agent: *",
        "Disallow: /admin",
        "Disallow: /api/",
        "Disallow: /django-admin/",
        "",
        f"Sitemap: {base}/sitemap.xml",
    ]
    return HttpResponse("\n".join(lines) + "\n", content_type="text/plain")
