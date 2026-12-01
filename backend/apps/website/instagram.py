"""Pulls the business's own reels from Instagram so the website can play them.

Uses the official Instagram API (Instagram Login, graph.instagram.com) with a long-lived access token
that the owner pastes into the admin panel. Instagram's video links expire after a while, so the reel
list is re-read whenever it is older than STALE (in the background, while visitors get the cached list),
and the token, which lasts 60 days, is renewed automatically every REFRESH_EVERY.
"""

import json
import logging
import re
import threading
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta
from html import unescape

from django.core.files.base import ContentFile
from django.db import close_old_connections, transaction
from django.utils import timezone

from .models import InstagramConnection, InstagramReel

logger = logging.getLogger(__name__)

GRAPH = "https://graph.instagram.com"
MEDIA_FIELDS = "id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp"
STALE = timedelta(minutes=30)
RETRY_AFTER_ERROR = timedelta(minutes=10)
REFRESH_EVERY = timedelta(days=7)
TOKEN_LIFETIME = timedelta(days=60)
TIMEOUT = 10
MAX_COVER_BYTES = 5 * 1024 * 1024
PREVIEW_TIMEOUT = 6
MAX_PAGE_BYTES = 1_500_000
# Instagram serves media from its own CDNs; refuse anything else.
CDN_HOST = re.compile(r"(^|\.)(cdninstagram\.com|fbcdn\.net)$")
REEL_LINK = re.compile(r"instagram\.com/(?:[\w.]+/)?(reels?|p|tv)/([\w-]+)", re.I)


class InstagramError(Exception):
    pass


def _get(path, **params):
    url = f"{GRAPH}{path}?{urllib.parse.urlencode(params)}"
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"Accept": "application/json"}), timeout=TIMEOUT) as res:
            return json.loads(res.read())
    except urllib.error.HTTPError as exc:
        try:
            err = json.loads(exc.read()).get("error", {})
        except (ValueError, AttributeError):
            err = {}
        if err.get("code") == 190 or err.get("type") == "OAuthException":
            raise InstagramError("The access token is invalid or has expired. Generate a new one and paste it again.") from exc
        raise InstagramError(err.get("message") or f"Instagram returned HTTP {exc.code}.") from exc
    except (urllib.error.URLError, TimeoutError, ValueError) as exc:
        raise InstagramError("Couldn't reach Instagram. Check the server's internet connection.") from exc


def _cdn_url(url):
    try:
        parts = urllib.parse.urlsplit(url or "")
    except ValueError:
        return ""
    return url if parts.scheme == "https" and CDN_HOST.search(parts.hostname or "") else ""


def embed_url(link):
    """Instagram's own player for a reel or post link (works for any public reel, no token needed)."""
    m = REEL_LINK.search(link or "")
    if not m:
        return ""
    kind = "reel" if m.group(1).lower().startswith("reel") else m.group(1).lower()
    return f"https://www.instagram.com/{kind}/{m.group(2)}/embed/"


def title_from(caption):
    for line in (caption or "").splitlines():
        line = re.sub(r"[#@][\w.]+", "", line).strip(" -–—|·•\t")
        line = re.sub(r"\s{2,}", " ", line)
        if line:
            return line if len(line) <= 80 else line[:77].rstrip() + "…"
    return "Instagram reel"


def _shortcode(link):
    m = REEL_LINK.search(link or "")
    return m.group(2) if m else ""


def _meta(html, prop):
    m = re.search(rf'<meta[^>]+(?:property|name)=["\']{re.escape(prop)}["\'][^>]*content=["\']([^"\']*)', html, re.I) or re.search(
        rf'<meta[^>]+content=["\']([^"\']*)["\'][^>]*(?:property|name)=["\']{re.escape(prop)}["\']', html, re.I
    )
    return unescape(m.group(1)).strip() if m else ""


def _quoted_caption(text):
    """Instagram's preview text looks like: 12 likes - name on 3 Nov 2026: "the caption". Keep just the caption."""
    m = re.search(r':\s*["“](.+)["”]\s*\.?\s*$', text or "", re.S)
    return (m.group(1) if m else "").strip()


def link_preview(link):
    """Best effort: the cover image and caption of a public reel, read from its link-preview tags.

    Only ever requests www.instagram.com (the URL is rebuilt from the reel's code) and Instagram's CDNs.
    Returns {"cover": bytes | None, "caption": str}; both are empty when Instagram doesn't share them.
    """
    out = {"cover": None, "caption": ""}
    code = _shortcode(link)
    if not code:
        return out
    req = urllib.request.Request(
        f"https://www.instagram.com/reel/{code}/",
        headers={"User-Agent": "facebookexternalhit/1.1", "Accept": "text/html", "Accept-Language": "en"},
    )
    try:
        with urllib.request.urlopen(req, timeout=PREVIEW_TIMEOUT) as res:
            html = res.read(MAX_PAGE_BYTES).decode("utf-8", "replace")
    except (urllib.error.URLError, TimeoutError, ValueError, OSError):
        return out
    out["caption"] = _quoted_caption(_meta(html, "og:title")) or _quoted_caption(_meta(html, "og:description"))
    out["cover"] = _download_cover(_meta(html, "og:image"))
    return out


def fill_from_link(reel):
    """For a hand-added reel: fetch its cover (if none was uploaded) and caption, and title it from the caption if untitled."""
    if reel.ig_id or not reel.url:
        return
    info = link_preview(reel.url)
    changed = []
    if info["caption"]:
        reel.caption = info["caption"]
        changed.append("caption")
    if not reel.title.strip():
        reel.title = title_from(info["caption"])
        changed.append("title")
    if info["cover"] and not reel.thumbnail:
        reel.thumbnail.save(f"reel-{_shortcode(reel.url)}.jpg", ContentFile(info["cover"]), save=False)
        changed.append("thumbnail")
    if changed:
        reel.save(update_fields=changed + ["updated_at"])


def verify_token(token):
    """Checks a token and returns the account it belongs to: {"user_id", "username", "account_type"}."""
    token = (token or "").strip()
    if not token:
        raise InstagramError("Paste the access token.")
    me = _get("/me", fields="user_id,username,account_type", access_token=token)
    if not me.get("username"):
        raise InstagramError("Instagram didn't return an account for this token.")
    return me


def connect(token):
    me = verify_token(token)
    conn = InstagramConnection.load()
    now = timezone.now()
    conn.access_token = token.strip()
    conn.user_id = str(me.get("user_id") or me.get("id") or "")
    conn.username = me["username"]
    conn.token_refreshed_at = now
    conn.token_expires_at = now + TOKEN_LIFETIME
    conn.last_error = ""
    conn.last_synced_at = None
    conn.save()
    return sync(force=True)


@transaction.atomic
def disconnect():
    conn = InstagramConnection.load()
    conn.access_token = conn.user_id = conn.username = conn.last_error = ""
    conn.token_expires_at = conn.token_refreshed_at = conn.last_synced_at = conn.last_attempt_at = None
    conn.save()
    _delete(InstagramReel.objects.filter(ig_id__isnull=False))


def _delete(queryset):
    for reel in queryset:
        if reel.thumbnail:
            reel.thumbnail.delete(save=False)
        reel.delete()


def _refresh_token(conn, now):
    if conn.token_refreshed_at and now - conn.token_refreshed_at < REFRESH_EVERY:
        return
    data = _get("/refresh_access_token", grant_type="ig_refresh_token", access_token=conn.access_token)
    if data.get("access_token"):
        conn.access_token = data["access_token"]
        conn.token_refreshed_at = now
        conn.token_expires_at = now + timedelta(seconds=int(data.get("expires_in") or TOKEN_LIFETIME.total_seconds()))


def _fetch_reels(conn):
    reels, params, pages = [], {"fields": MEDIA_FIELDS, "limit": 50, "access_token": conn.access_token}, 0
    path = "/me/media"
    while path and len(reels) < conn.reel_limit and pages < 4:
        data = _get(path, **params)
        reels += [m for m in data.get("data", []) if m.get("media_type") == "VIDEO" and _cdn_url(m.get("media_url"))]
        after = data.get("paging", {}).get("cursors", {}).get("after") if data.get("paging", {}).get("next") else None
        path, params, pages = (path if after else None), {**params, "after": after}, pages + 1
    return reels[: conn.reel_limit]


def _download_cover(url):
    url = _cdn_url(url)
    if not url:
        return None
    try:
        with urllib.request.urlopen(url, timeout=TIMEOUT) as res:
            if not res.headers.get_content_type().startswith("image/"):
                return None
            data = res.read(MAX_COVER_BYTES + 1)
    except (urllib.error.URLError, TimeoutError, ValueError):
        return None
    return data if 0 < len(data) <= MAX_COVER_BYTES else None


def _posted_at(value):
    try:
        return datetime.strptime(value, "%Y-%m-%dT%H:%M:%S%z")
    except (TypeError, ValueError):
        return None


def _save(items):
    seen = []
    for m in items:
        seen.append(m["id"])
        reel = InstagramReel.objects.filter(ig_id=m["id"]).first() or InstagramReel(
            ig_id=m["id"], title=title_from(m.get("caption")), art="kitchen", is_published=True
        )
        reel.caption = (m.get("caption") or "")[:2200]
        reel.url = (m.get("permalink") or "")[:500]
        reel.video_url = _cdn_url(m.get("media_url"))[:2000]
        reel.posted_at = _posted_at(m.get("timestamp"))
        if not reel.thumbnail:
            cover = _download_cover(m.get("thumbnail_url"))
            if cover:
                reel.thumbnail.save(f"ig-{m['id']}.jpg", ContentFile(cover), save=False)
        reel.save()
    # Reels deleted (or archived) on Instagram leave the website too.
    _delete(InstagramReel.objects.filter(ig_id__isnull=False).exclude(ig_id__in=seen))
    return len(seen)


def sync(force=False):
    """Re-reads the reels if the cached list is stale (or `force`). Never raises; the outcome is stored on the connection."""
    conn = InstagramConnection.load()
    if not conn.access_token:
        return status(conn)
    now = timezone.now()
    if not force:
        if conn.last_synced_at and now - conn.last_synced_at < STALE:
            return status(conn)
        if conn.last_error and conn.last_attempt_at and now - conn.last_attempt_at < RETRY_AFTER_ERROR:
            return status(conn)
    # Claim this run so simultaneous visitors don't all call Instagram at once.
    claimed = InstagramConnection.objects.filter(pk=conn.pk, last_attempt_at=conn.last_attempt_at).update(last_attempt_at=now)
    if not claimed and not force:
        return status(conn)
    conn.last_attempt_at = now
    try:
        _refresh_token(conn, now)
        items = _fetch_reels(conn)
        with transaction.atomic():
            _save(items)
        conn.last_synced_at = now
        conn.last_error = ""
    except InstagramError as exc:
        conn.last_error = str(exc)[:300]
        logger.warning("Instagram sync failed: %s", exc)
    conn.save()
    return status(conn)


def sync_in_background():
    """Called on public reel requests: refreshes a stale list without making the visitor wait (except the very first time)."""
    conn = InstagramConnection.load()
    if not conn.access_token:
        return
    if not InstagramReel.objects.filter(ig_id__isnull=False).exists() and not conn.last_attempt_at:
        sync()
        return
    if conn.last_synced_at and timezone.now() - conn.last_synced_at < STALE:
        return

    def run():
        try:
            sync()
        except Exception:  # noqa: BLE001 — a background refresh must never crash the worker
            logger.exception("Instagram background sync crashed")
        finally:
            close_old_connections()

    threading.Thread(target=run, daemon=True).start()


def status(conn=None):
    conn = conn or InstagramConnection.load()
    return {
        "connected": bool(conn.access_token),
        "username": conn.username,
        "last_synced_at": conn.last_synced_at,
        "last_error": conn.last_error,
        "token_expires_at": conn.token_expires_at,
        "reel_limit": conn.reel_limit,
        "synced_reels": InstagramReel.objects.filter(ig_id__isnull=False).count(),
    }
