"""Generates demo 'photos' of interiors with Pillow, so the showcase needs no internet or licensed images.

Every image carries a small DEMO mark so it is never mistaken for a real project photo.
"""

import io
import math
import random

from django.core.files.base import ContentFile
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1600, 1000

PALETTES = {
    "teak": ("#A8734A", "#E7D3B6"),
    "light-teak": ("#C49A6C", "#F3EADC"),
    "walnut": ("#6B4A33", "#E9DFD0"),
    "sage": ("#5F7461", "#F1EBDF"),
    "charcoal": ("#3B3631", "#E2D2BA"),
    "navy": ("#3D4A5C", "#EFE6D6"),
    "ivory": ("#EFE6D6", "#A8734A"),
}


def _font(size, serif=False):
    for name in (["georgia.ttf", "DejaVuSerif.ttf"] if serif else ["segoeui.ttf", "arial.ttf", "DejaVuSans.ttf"]):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default(size=size)


def _hex(c):
    c = c.lstrip("#")
    return tuple(int(c[i : i + 2], 16) for i in (0, 2, 4))


def _shade(c, f):
    r, g, b = _hex(c) if isinstance(c, str) else c
    return tuple(max(0, min(255, int(v * f))) for v in (r, g, b))


def _vgrad(img, box, top, bottom):
    d = ImageDraw.Draw(img)
    x0, y0, x1, y1 = box
    t, b = _hex(top) if isinstance(top, str) else top, _hex(bottom) if isinstance(bottom, str) else bottom
    for y in range(y0, y1):
        k = (y - y0) / max(1, y1 - y0)
        d.line([(x0, y), (x1, y)], fill=tuple(int(t[i] + (b[i] - t[i]) * k) for i in range(3)))


def _grain(d, box, color, rnd, n=7):
    x0, y0, x1, y1 = box
    dark = _shade(color, 0.86)
    for i in range(n):
        y = y0 + (y1 - y0) * (i + 0.5) / n + rnd.uniform(-4, 4)
        pts = [(x, y + 3 * math.sin(x / rnd.uniform(40, 90) + i)) for x in range(int(x0), int(x1), 12)]
        if len(pts) > 1:
            d.line(pts, fill=dark, width=1)


def _glow(img, center, radius, color, strength=150):
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).ellipse([center[0] - radius, center[1] - radius, center[0] + radius, center[1] + radius], fill=strength)
    mask = mask.filter(ImageFilter.GaussianBlur(radius / 2))
    img.paste(Image.new("RGB", img.size, _hex(color)), (0, 0), mask)


def _light_beam(img, rnd):
    mask = Image.new("L", img.size, 0)
    x = rnd.randint(900, 1300)
    ImageDraw.Draw(mask).polygon([(x, 0), (x + 380, 0), (x - 200, H), (x - 700, H)], fill=55)
    img.paste(Image.new("RGB", img.size, (255, 246, 226)), (0, 0), mask.filter(ImageFilter.GaussianBlur(60)))


def _finish(img, label="DEMO"):
    # Vignette + slight softness for a photographic feel, then the DEMO mark.
    vig = Image.new("L", img.size, 0)
    ImageDraw.Draw(vig).ellipse([-200, -160, img.width + 200, img.height + 160], fill=255)
    vig = vig.filter(ImageFilter.GaussianBlur(160))
    img = Image.composite(img, Image.new("RGB", img.size, (40, 28, 20)), vig.point(lambda v: 150 + v * 105 // 255))
    img = img.filter(ImageFilter.GaussianBlur(0.6))
    d = ImageDraw.Draw(img, "RGBA")
    f = _font(max(14, img.width // 70))
    tw = d.textlength(label, font=f)
    pad = img.width // 120
    x1, y1 = img.width - pad * 2, img.height - pad * 2
    d.rounded_rectangle([x1 - tw - pad * 2, y1 - f.size - pad * 1.4, x1, y1], radius=pad, fill=(0, 0, 0, 110))
    d.text((x1 - tw - pad, y1 - f.size - pad * 0.8), label, font=f, fill=(255, 255, 255, 230))
    return img


def _floor(img, rnd, y=780, tone="#B79A78"):
    _vgrad(img, (0, y, W, H), _shade(tone, 1.05), _shade(tone, 0.78))
    d = ImageDraw.Draw(img)
    for i in range(9):
        d.line([(i * 220 - 100, H), (i * 200 + 40, y)], fill=_shade(tone, 0.9), width=2)


def _plant(d, x, y, pot="#A8734A"):
    d.rounded_rectangle([x - 50, y, x + 50, y + 120], radius=10, fill=_hex(pot))
    for dx, r, c in ((-30, 60, "#6d9670"), (25, 70, "#5f8a63"), (0, 80, "#86ad86")):
        d.ellipse([x + dx - r, y - r * 1.6, x + dx + r, y], fill=_hex(c))


def kitchen(rnd, palette=None, layout=None):
    lower, upper = PALETTES[palette or rnd.choice(["teak", "light-teak", "walnut", "sage", "charcoal", "navy"])]
    layout = layout or rnd.choice(["L", "Straight", "Parallel"])
    img = Image.new("RGB", (W, H))
    _vgrad(img, (0, 0, W, 780), "#F1E7D8", "#DCCDB7")
    _floor(img, rnd)
    d = ImageDraw.Draw(img)
    # window
    d.rectangle([1130, 150, 1460, 480], fill=(226, 239, 226))
    _vgrad(img, (1130, 150, 1460, 400), "#CFE6F0", "#EEF3E6")
    d.ellipse([1150, 380, 1320, 500], fill=(150, 185, 145))
    d.ellipse([1280, 370, 1470, 520], fill=(125, 168, 128))
    d.rectangle([1130, 150, 1460, 480], outline=(255, 255, 255), width=14)
    d.line([(1295, 150), (1295, 480)], fill=(255, 255, 255), width=10)
    _light_beam(img, rnd)
    d = ImageDraw.Draw(img)
    ux, uw = 120, 960
    for i in range(5):
        x = ux + i * 192
        d.rounded_rectangle([x, 120, x + 186, 380], radius=6, fill=_hex(upper))
        d.rectangle([x + 10, 130, x + 176, 370], outline=_shade(upper, 0.92), width=2)
        d.rounded_rectangle([x + 150, 330, x + 170, 335], radius=2, fill=(60, 60, 60))
    d.rectangle([ux, 380, ux + uw, 570], fill=(244, 238, 228))
    for r in range(4):
        for c in range(21):
            xx = ux + c * 48 - (24 if r % 2 else 0)
            d.rectangle([xx, 384 + r * 47, xx + 46, 429 + r * 47], outline=(228, 220, 206))
    d.polygon([(560, 380), (620, 300), (740, 300), (800, 380)], fill=(209, 201, 188))
    d.rectangle([ux - 20, 570, ux + uw + 20, 596], fill=(242, 236, 226))
    d.rectangle([ux - 20, 592, ux + uw + 20, 598], fill=(190, 180, 168))
    for i in range(6):
        w = uw / 6
        x = ux + i * w
        d.rounded_rectangle([x + 3, 600, x + w - 3, 790], radius=5, fill=_hex(lower))
        _grain(d, (x + 3, 600, x + w - 3, 790), lower, rnd)
        d.rounded_rectangle([x + w / 2 - 30, 618, x + w / 2 + 30, 623], radius=2, fill=(40, 40, 40))
    d.rectangle([600, 562, 760, 572], fill=(30, 30, 30))
    d.rounded_rectangle([300, 563, 450, 572], radius=4, fill=(154, 154, 154))
    d.line([(372, 563), (372, 505), (395, 485), (406, 485)], fill=(136, 136, 136), width=7)
    d.rounded_rectangle([880, 520, 914, 570], radius=6, fill=_hex("#C49A6C"))
    if layout != "Straight":
        ix, iw = (60, 1120) if layout == "Parallel" else (230, 760)
        d.rectangle([ix - 20, 760, ix + iw + 20, 782], fill=(242, 236, 226))
        d.rounded_rectangle([ix, 780, ix + iw, 980], radius=5, fill=_shade(lower, 0.92))
        _grain(d, (ix, 780, ix + iw, 980), _shade(lower, 0.92), rnd)
        d.ellipse([680, 716, 728, 764], fill=(232, 165, 75))
        d.ellipse([725, 728, 761, 764], fill=(197, 213, 138))
    py = 90 if layout == "Straight" else 560
    for x in (420, 640, 860):
        d.line([(x, 0), (x, py)], fill=(34, 34, 34), width=2)
        d.chord([x - 40, py - 40, x + 40, py + 40], 180, 360, fill=(59, 54, 49))
        _glow(img, (x, py + 40), 120, "#FFD79A", 90)
        d = ImageDraw.Draw(img)
    return _finish(img)


def wardrobe(rnd, palette=None):
    a, b = PALETTES[palette or rnd.choice(["teak", "light-teak", "walnut", "sage", "ivory"])]
    img = Image.new("RGB", (W, H))
    _vgrad(img, (0, 0, W, 820), "#F1E8DB", "#DDD0BD")
    _floor(img, rnd, 820, "#C4AE90")
    _light_beam(img, rnd)
    d = ImageDraw.Draw(img)
    d.rectangle([200, 60, 1200, 150], fill=_hex(b))
    for i in range(1, 4):
        d.line([(200 + i * 250, 60), (200 + i * 250, 150)], fill=_shade(b, 0.9), width=2)
    d.rectangle([200, 160, 1200, 820], fill=(233, 223, 208))
    for i, x in enumerate(range(200, 1200, 250)):
        c = a if i % 2 == 0 else b
        if i == 2:
            d.rectangle([x, 160, x + 250, 820], fill=(247, 241, 231))
            for y in (260, 420, 560):
                d.rectangle([x + 10, y, x + 240, y + 8], fill=_hex(a))
            d.line([(x + 20, 200), (x + 230, 200)], fill=(136, 136, 136), width=5)
            for k, col in enumerate(("#c8b8a2", "#7c8c7e", "#d9c9b4", "#556a5b", "#b7967a")):
                xx = x + 40 + k * 40
                d.polygon([(xx, 200), (xx - 18, 250), (xx + 18, 250)], fill=_hex(col))
                d.rectangle([xx - 14, 250, xx + 14, 330], fill=_hex(col))
            for k, col in enumerate(("#9fb3a3", "#cdb79a", "#e4d9c6")):
                d.rectangle([x + 30 + k * 65, 390, x + 85 + k * 65, 420], fill=_hex(col))
            d.rounded_rectangle([x + 15, 600, x + 235, 670], radius=4, fill=_hex(a))
            d.rounded_rectangle([x + 15, 680, x + 235, 750], radius=4, fill=_hex(a))
        else:
            d.rounded_rectangle([x + 3, 163, x + 247, 817], radius=4, fill=_hex(c))
            if c == a:
                _grain(d, (x + 3, 163, x + 247, 817), c, rnd, 12)
            hx = x + (14 if i % 2 else 226)
            d.rounded_rectangle([hx, 420, hx + 6, 560], radius=3, fill=(60, 60, 60))
    d.rectangle([1290, 560, 1500, 820], fill=_hex("#7E5232"))
    d.rounded_rectangle([1300, 520, 1490, 570], radius=10, fill=(241, 234, 223))
    _plant(d, 1395, 400, "#6B4A33")
    return _finish(img)


def window(rnd, palette=None):
    frame = rnd.choice(["#FBFAF7", "#7E5232", "#3B3631"])
    img = Image.new("RGB", (W, H))
    _vgrad(img, (0, 0, W, 840), "#EFE6D8", "#E2D5C2")
    _floor(img, rnd, 840, "#CBB497")
    _vgrad(img, (330, 120, 1270, 840), "#B8DCEE", "#F5EFE0")
    d = ImageDraw.Draw(img)
    d.ellipse([1070, 200, 1170, 300], fill=(255, 246, 214))
    d.polygon([(330, 640), (570, 560), (850, 600), (1270, 560), (1270, 840), (330, 840)], fill=(134, 173, 134))
    d.polygon([(330, 720), (730, 690), (1270, 730), (1270, 840), (330, 840)], fill=(109, 150, 112))
    d.rectangle([330, 120, 1270, 840], outline=_hex(frame), width=34)
    d.line([(800, 120), (800, 840)], fill=_hex(frame), width=26)
    d.line([(330, 330), (1270, 330)], fill=_hex(frame), width=20)
    for x in (260, 1260):
        d.polygon([(x, 90), (x + 80, 90), (x + 60, 850), (x + 20, 850)], fill=(234, 220, 199))
    d.rounded_rectangle([220, 80, 1380, 92], radius=6, fill=_hex("#7E5232"))
    _plant(d, 1460, 700)
    _light_beam(img, rnd)
    return _finish(img)


def living(rnd, palette=None):
    wood, _ = PALETTES[palette or rnd.choice(["teak", "walnut", "light-teak"])]
    sofa = rnd.choice(["#5F7461", "#3D4A5C", "#A8734A", "#8B6F5A"])
    img = Image.new("RGB", (W, H))
    _vgrad(img, (0, 0, W, 780), "#F2EADD", "#E0D3C0")
    _floor(img, rnd)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 620, 780], fill=(231, 220, 203))
    for i in range(10):
        d.rectangle([i * 62, 0, i * 62 + 58, 780], fill=_shade(wood, 1.15 if i % 2 else 1.08))
    d.rounded_rectangle([80, 160, 540, 460], radius=6, fill=(34, 34, 34))
    d.rectangle([92, 172, 528, 448], fill=(51, 64, 58))
    d.polygon([(92, 448), (232, 328), (332, 408), (412, 348), (528, 448)], fill=(76, 99, 82))
    d.rounded_rectangle([60, 560, 560, 680], radius=6, fill=_hex(wood))
    _grain(d, (60, 560, 560, 680), wood, rnd)
    d.rounded_rectangle([760, 560, 1320, 720], radius=30, fill=_hex(sofa))
    d.rounded_rectangle([740, 520, 1340, 610], radius=40, fill=_shade(sofa, 1.08))
    d.rounded_rectangle([800, 490, 910, 570], radius=18, fill=(234, 219, 194))
    d.rounded_rectangle([1180, 490, 1290, 570], radius=18, fill=(214, 180, 142))
    d.ellipse([740, 800, 1340, 900], fill=(220, 203, 176))
    d.rounded_rectangle([900, 780, 1180, 802], radius=10, fill=_hex("#6B4A33"))
    d.line([(1040, 0), (1040, 300)], fill=(51, 51, 51), width=2)
    d.ellipse([994, 274, 1086, 366], fill=(243, 229, 200))
    _glow(img, (1040, 380), 220, "#FFE3AD", 70)
    d = ImageDraw.Draw(img)
    _plant(d, 660, 690)
    return _finish(img)


def bathroom(rnd, palette=None):
    wood, _ = PALETTES[palette or rnd.choice(["teak", "walnut", "light-teak", "charcoal"])]
    img = Image.new("RGB", (W, H))
    _vgrad(img, (0, 0, W, 800), "#EDE7DE", "#DCD3C6")
    d = ImageDraw.Draw(img)
    for r in range(0, 800, 100):
        for c in range(0, W, 100):
            d.rectangle([c, r, c + 98, r + 98], outline=(214, 205, 192))
    _floor(img, rnd, 800, "#BFB2A0")
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([520, 120, 1080, 440], radius=160, fill=(214, 226, 230), outline=_hex("#C49A6C"), width=10)
    d.rounded_rectangle([420, 520, 1180, 800], radius=8, fill=_hex(wood))
    _grain(d, (420, 520, 1180, 800), wood, rnd)
    d.line([(800, 540), (800, 790)], fill=_shade(wood, 0.8), width=3)
    d.rectangle([400, 500, 1200, 524], fill=(244, 240, 234))
    d.ellipse([680, 470, 920, 520], fill=(250, 250, 250))
    d.line([(800, 470), (800, 430), (830, 430)], fill=(160, 160, 160), width=8)
    _plant(d, 1340, 640)
    _light_beam(img, rnd)
    return _finish(img)


def before(rnd, palette=None):
    img = Image.new("RGB", (W, H))
    _vgrad(img, (0, 0, W, 760), "#A99C86", "#8E826E")
    _floor(img, rnd, 760, "#7D705D")
    d = ImageDraw.Draw(img)
    for i in range(4):
        x = 140 + i * 240
        d.rectangle([x, 130, x + 230, 380], fill=(122, 90, 60))
        d.rectangle([x + 10, 140, x + 220, 370], outline=(94, 67, 43), width=4)
        d.line([(x + 40, 200), (x + 100, 240)], fill=(74, 53, 34), width=3)
    d.rectangle([120, 380, 1100, 570], fill=(194, 181, 156))
    d.rectangle([100, 570, 1120, 594], fill=(143, 138, 128))
    for i in range(5):
        x = 120 + i * 196
        d.rectangle([x, 596, x + 190, 786], fill=(110, 80, 56))
        d.ellipse([x + 40, 700, x + 110, 760], fill=(80, 58, 38))
    d.rectangle([300, 520, 380, 570], fill=(150, 70, 60))
    img.paste(Image.new("RGB", img.size, (43, 32, 20)), (0, 0), Image.new("L", img.size, 50))
    return _finish(img, "DEMO · BEFORE")


def _initials(name):
    """'Demo — Priya R.' -> 'PR'. Skips the demo prefix and any word that doesn't start with a letter
    (dashes, '&'), which the serif font can't draw and which aren't initials anyway."""
    words = [w for w in name.split() if w[:1].isalpha()]
    if len(words) > 1 and words[0].lower() == "demo":
        words = words[1:]
    return "".join(w[0] for w in words[:2]).upper() or "?"


def portrait(rnd, name, palette=None):
    """Square avatar with initials, for demo reviews and the owner photo."""
    size = 640
    bg = rnd.choice(["#A8734A", "#5F7461", "#7E5232", "#3D4A5C", "#C49A6C"])
    img = Image.new("RGB", (size, size))
    _vgrad(img, (0, 0, size, size), _shade(bg, 1.15), _shade(bg, 0.8))
    d = ImageDraw.Draw(img)
    initials = _initials(name)
    f = _font(240, serif=True)
    tw = d.textlength(initials, font=f)
    d.text(((size - tw) / 2, size / 2 - 150), initials, font=f, fill=(255, 248, 238))
    return _finish(img)


def material(rnd, palette=None):
    img = Image.new("RGB", (W, H))
    _vgrad(img, (0, 0, W, H), "#E3D8C8", "#CFC1AD")
    d = ImageDraw.Draw(img)
    swatches = ["#A8734A", "#D9BC98", "#EFE6D6", "#6B4A33", "#5F7461", "#D8C3B1", "#7E5232"]
    for i, c in enumerate(swatches):
        x, y = 120 + (i % 4) * 360, 120 + (i // 4) * 420
        tile = Image.new("RGBA", (300, 300), _hex(c) + (255,))
        td = ImageDraw.Draw(tile)
        if i % 2:
            _grain(td, (0, 0, 300, 300), c, rnd, 10)
        td.rectangle([0, 0, 300, 22], fill=(255, 255, 255, 70))
        tile = tile.rotate(rnd.uniform(-9, 9), expand=True, resample=Image.BICUBIC)
        shadow = Image.new("L", tile.size, 0)
        shadow.paste(tile.split()[3])
        img.paste((40, 30, 20), (x + 14, y + 18), shadow.filter(ImageFilter.GaussianBlur(10)).point(lambda v: v // 4))
        img.paste(tile, (x, y), tile)
    return _finish(img)


SCENES = {"kitchen": kitchen, "wardrobe": wardrobe, "window": window, "living": living, "bathroom": bathroom, "before": before, "material": material}

# Maps the site's artwork keys / work categories to a scene.
FOR_ART = {"kitchen": "kitchen", "wardrobe": "wardrobe", "windowArt": "window", "home": "living", "material": "material", "before": "before"}
FOR_CATEGORY = {"KITCHEN": "kitchen", "WARDROBE": "wardrobe", "WINDOWS": "window", "FULL_HOME": "living", "LIVING": "living", "BATHROOM": "bathroom", "OTHER": "living"}


def photo(scene, name, seed, size=(1400, 875), **kw):
    """Returns a ContentFile JPEG for the given scene."""
    rnd = random.Random(seed)
    img = SCENES[scene](rnd, **kw)
    if size and size != img.size:
        # Crop to the target aspect ratio (e.g. portrait reels), then resize.
        tw, th = size
        r = tw / th
        if img.width / img.height > r:
            nw = int(img.height * r)
            left = (img.width - nw) // 2
            img = img.crop((left, 0, left + nw, img.height))
        img = img.resize(size, Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=84, optimize=True, progressive=True)
    return ContentFile(buf.getvalue(), name=f"demo-{name}.jpg")


def avatar(name, seed):
    rnd = random.Random(seed)
    img = portrait(rnd, name)
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=86)
    slug = "".join(ch for ch in name.lower() if ch.isalnum())[:20]
    return ContentFile(buf.getvalue(), name=f"demo-avatar-{slug}.jpg")
