"""Instagram reel sync, with Instagram's API replaced by canned responses."""

from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.website import instagram
from apps.website.models import InstagramConnection, InstagramReel

CDN = "https://scontent.cdninstagram.com/v/"
REAL_LINK_PREVIEW = instagram.link_preview


def media(i, **kw):
    return {
        "id": f"1790{i}", "media_type": "VIDEO", "media_product_type": "REELS", "caption": f"Kitchen reel {i} #upvc @national_interior_",
        "media_url": f"{CDN}video{i}.mp4?oe=1", "thumbnail_url": f"{CDN}cover{i}.jpg", "permalink": f"https://www.instagram.com/reel/ABC{i}/",
        "timestamp": f"2026-11-{10 + i:02d}T10:00:00+0000", **kw,
    }


@pytest.fixture(autouse=True)
def no_link_preview(monkeypatch):
    """Tests never reach instagram.com; individual tests swap in their own preview."""
    preview = {"cover": None, "caption": ""}
    monkeypatch.setattr(instagram, "link_preview", lambda link: dict(preview))
    return preview


@pytest.fixture
def fake_instagram(monkeypatch, settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    state = {"media": [media(1), media(2), {**media(3), "media_type": "IMAGE"}], "calls": [], "fail": None}

    def fake_get(path, **params):
        state["calls"].append(path)
        if state["fail"]:
            raise instagram.InstagramError(state["fail"])
        if path == "/me":
            if params["access_token"] != "IGgood":
                raise instagram.InstagramError("Invalid OAuth access token.")
            return {"user_id": "1784", "username": "national_interior_", "account_type": "BUSINESS"}
        if path == "/me/media":
            return {"data": state["media"]}
        if path == "/refresh_access_token":
            return {"access_token": "IGrenewed", "expires_in": 5184000}
        raise AssertionError(path)

    monkeypatch.setattr(instagram, "_get", fake_get)
    monkeypatch.setattr(instagram, "_download_cover", lambda url: b"\xff\xd8jpeg" if url else None)
    return state


@pytest.fixture
def owner(db):
    from apps.accounts.models import Role, User

    User.objects.create_user(email="o@test.in", password="Owner-pass-123", full_name="Owner", role=Role.OWNER)
    c = APIClient()
    c.credentials(HTTP_AUTHORIZATION="Bearer " + c.post("/api/v1/auth/login/", {"email": "o@test.in", "password": "Owner-pass-123"}, format="json").data["access"])
    return c


@pytest.mark.django_db
def test_connect_pulls_reels_and_site_plays_them(fake_instagram, owner):
    res = owner.patch("/api/v1/cms/instagram/", {"access_token": "IGgood"}, format="json")
    assert res.status_code == 200, res.data
    assert res.data["connected"] and res.data["username"] == "national_interior_" and res.data["synced_reels"] == 2

    reels = APIClient().get("/api/v1/website/reels/").data
    assert [r["title"] for r in reels] == ["Kitchen reel 2", "Kitchen reel 1"]  # newest first, hashtags stripped
    assert reels[0]["video_url"].startswith(CDN) and reels[0]["thumbnail"].endswith(".jpg")
    assert reels[0]["embed_url"] == "https://www.instagram.com/reel/ABC2/embed/"
    # The token never reaches the public site.
    assert "IGgood" not in str(APIClient().get("/api/v1/website/settings/").data)


@pytest.mark.django_db
def test_bad_token_is_refused_and_nothing_is_saved(fake_instagram, owner):
    res = owner.patch("/api/v1/cms/instagram/", {"access_token": "IGbad"}, format="json")
    assert res.status_code == 400 and "Invalid OAuth" in res.data["access_token"][0]
    assert not InstagramConnection.load().access_token


@pytest.mark.django_db
def test_resync_updates_links_and_drops_deleted_reels(fake_instagram, owner):
    owner.patch("/api/v1/cms/instagram/", {"access_token": "IGgood"}, format="json")
    fake_instagram["media"] = [media(2, media_url=f"{CDN}video2-fresh.mp4")]
    res = owner.post("/api/v1/cms/instagram/sync/")
    assert res.data["synced_reels"] == 1
    assert InstagramReel.objects.get().video_url == f"{CDN}video2-fresh.mp4"


@pytest.mark.django_db
def test_failed_sync_keeps_old_reels_and_reports_error(fake_instagram, owner):
    owner.patch("/api/v1/cms/instagram/", {"access_token": "IGgood"}, format="json")
    fake_instagram["fail"] = "Instagram is down"
    res = owner.post("/api/v1/cms/instagram/sync/")
    assert res.data["last_error"] == "Instagram is down"
    assert len(APIClient().get("/api/v1/website/reels/").data) == 2


@pytest.mark.django_db
def test_token_is_renewed_weekly(fake_instagram, owner):
    owner.patch("/api/v1/cms/instagram/", {"access_token": "IGgood"}, format="json")
    InstagramConnection.objects.update(token_refreshed_at=timezone.now() - timedelta(days=8))
    instagram.sync(force=True)
    assert InstagramConnection.load().access_token == "IGrenewed"


@pytest.mark.django_db
def test_only_instagram_cdn_videos_are_used(fake_instagram, owner):
    fake_instagram["media"] = [media(1, media_url="https://evil.example.com/x.mp4")]
    owner.patch("/api/v1/cms/instagram/", {"access_token": "IGgood"}, format="json")
    assert InstagramReel.objects.count() == 0


@pytest.mark.django_db
def test_hand_added_reel_needs_a_reel_link_and_plays_via_embed(owner):
    bad = owner.post("/api/v1/cms/reels/", {"title": "Profile", "url": "https://www.instagram.com/national_interior_/"}, format="json")
    assert bad.status_code == 400 and "single reel" in str(bad.data["url"])
    ok = owner.post("/api/v1/cms/reels/", {"title": "Wardrobe", "url": "https://www.instagram.com/reel/XYZ_9/"}, format="json")
    assert ok.status_code == 201, ok.data
    [reel] = APIClient().get("/api/v1/website/reels/").data
    assert reel["embed_url"] == "https://www.instagram.com/reel/XYZ_9/embed/" and reel["video_url"] == ""


@pytest.mark.django_db
def test_disconnect_removes_synced_reels(fake_instagram, owner):
    owner.patch("/api/v1/cms/instagram/", {"access_token": "IGgood"}, format="json")
    assert owner.delete("/api/v1/cms/instagram/").status_code == 204
    assert not InstagramReel.objects.exists() and not InstagramConnection.load().access_token


def test_titles_from_captions():
    assert instagram.title_from("#reels\nOur new L-shaped kitchen in Podanur 🔥 #upvc") == "Our new L-shaped kitchen in Podanur 🔥"
    assert instagram.title_from("") == "Instagram reel"
    assert len(instagram.title_from("x" * 200)) == 78


@pytest.mark.django_db
def test_pasted_link_gets_cover_caption_and_title(owner, no_link_preview, settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    no_link_preview.update(cover=b"\xff\xd8jpeg", caption="L-shaped UPVC kitchen in Podanur #upvc")
    res = owner.post("/api/v1/cms/reels/", {"url": "https://www.instagram.com/reel/KIT_1/?igsh=abc"}, format="json")
    assert res.status_code == 201, res.data
    reel = InstagramReel.objects.get()
    assert reel.title == "L-shaped UPVC kitchen in Podanur" and reel.caption.startswith("L-shaped")
    assert reel.thumbnail.name.endswith(".jpg")
    [public] = APIClient().get("/api/v1/website/reels/").data
    assert public["thumbnail"] and public["embed_url"] == "https://www.instagram.com/reel/KIT_1/embed/"


@pytest.mark.django_db
def test_pasted_link_still_works_when_instagram_shares_nothing(owner):
    res = owner.post("/api/v1/cms/reels/", {"url": "https://www.instagram.com/reel/KIT_2/"}, format="json")
    assert res.status_code == 201, res.data
    reel = InstagramReel.objects.get()
    assert reel.title == "Instagram reel" and not reel.thumbnail


@pytest.mark.django_db
def test_own_title_and_cover_are_kept(owner, no_link_preview, settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    no_link_preview.update(caption="From Instagram")
    owner.post("/api/v1/cms/reels/", {"title": "My title", "url": "https://www.instagram.com/reel/KIT_3/"}, format="json")
    assert InstagramReel.objects.get().title == "My title"


def test_link_preview_only_asks_instagram(monkeypatch):
    seen = []

    class Res:
        def __init__(self, body):
            self.body = body

        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

        def read(self, n):
            return self.body

    def fake_open(req, timeout):
        seen.append(req.full_url)
        return Res(b'<meta property="og:title" content="Shop on Instagram: &quot;Wardrobe reveal&quot;"><meta property="og:image" content="https://evil.example/x.jpg">')

    monkeypatch.setattr(instagram.urllib.request, "urlopen", fake_open)
    monkeypatch.setattr(instagram, "_download_cover", lambda url: b"img" if instagram._cdn_url(url) else None)
    out = REAL_LINK_PREVIEW("https://www.instagram.com/someone/reel/AB_c/?x=1")
    assert seen == ["https://www.instagram.com/reel/AB_c/"]
    assert out == {"cover": None, "caption": "Wardrobe reveal"}  # the non-Instagram image is refused
