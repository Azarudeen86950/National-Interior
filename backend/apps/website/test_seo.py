import pytest
from django.core.cache import cache
from django.test import override_settings

from apps.website.models import Project, Service


@pytest.fixture
def content(db):
    cache.clear()  # sitemap/robots responses are cached
    Service.objects.create(title="UPVC Modular Kitchens", short_description="Kitchens", is_published=True)
    Service.objects.create(title="Hidden Service", short_description="Not live", is_published=False)
    Project.objects.create(title="Podanur 3BHK Kitchen", summary="A kitchen", is_published=True)
    Project.objects.create(title="Draft Project", summary="Not live", is_published=False)


def test_sitemap_lists_pages_and_only_published_content(client, content):
    res = client.get("/sitemap.xml", HTTP_HOST="testserver")
    assert res.status_code == 200
    xml = res.content.decode()
    for path in ("/</loc>", "/services</loc>", "/projects</loc>", "/about</loc>", "/contact</loc>"):
        assert f"http://testserver{path}" in xml
    assert "/services/upvc-modular-kitchens</loc>" in xml
    assert "/projects/podanur-3bhk-kitchen</loc>" in xml
    assert "hidden-service" not in xml and "draft-project" not in xml


@override_settings(SITE_URL="https://nationalinterior.in")
def test_sitemap_and_robots_use_site_url(client, content):
    xml = client.get("/sitemap.xml").content.decode()
    assert "<loc>https://nationalinterior.in/services/upvc-modular-kitchens</loc>" in xml
    robots = client.get("/robots.txt")
    assert robots["Content-Type"].startswith("text/plain")
    body = robots.content.decode()
    assert "Sitemap: https://nationalinterior.in/sitemap.xml" in body
    assert "Disallow: /admin" in body and "Disallow: /api/" in body
