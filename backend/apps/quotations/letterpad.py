"""National Interior letterpad, drawn with ReportLab so every PDF (quotations, blank letterpad) uses it.

Recreates docs/brand/National_Interior_Letterpad.pdf: dark top bar with a teak corner, logo + tagline,
teak/dark rule, faint logo watermark, and a sand footer band with WhatsApp / Instagram / Location.
Contact details come from Website → Company & contact, so the letterpad never goes out of date.
"""

from pathlib import Path

from django.conf import settings
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics

from apps.website.models import SiteSettings

W, H = A4
DARK = colors.HexColor("#2B221B")
TEAK = colors.HexColor("#A8734A")
SAND = colors.HexColor("#F7F0E8")
INK = colors.HexColor("#2C241E")
MARGIN = 45  # pt — matches the printed letterpad

BRAND = Path(settings.BASE_DIR) / "assets" / "brand"
_LOGO = BRAND / "logo.png"
_WATERMARK = BRAND / "logo-watermark.png"

# Where the page body can go (below the header rule, above the footer band).
BODY_TOP = 152  # pt from the top edge
BODY_BOTTOM = 92  # pt from the bottom edge


def _fmt_phone(p):
    d = "".join(ch for ch in p or "" if ch.isdigit())
    return f"+91 {d[-10:-5]} {d[-5:]}" if len(d) >= 10 else (p or "")


def contact_lines():
    """Footer contents from Company & contact settings."""
    s = SiteSettings.load()
    phones = [_fmt_phone(p) for p in (s.whatsapp, s.phone, s.phone_2) if p]
    phones = list(dict.fromkeys(phones))[:2]  # unique, max two
    area = (s.area or "Podanur, Coimbatore").replace(", Tamil Nadu", "")
    serving = s.service_area or "All of Tamil Nadu"
    serving = "Serving " + (serving[0].lower() + serving[1:] if serving.lower().startswith("all of") else serving)
    return {
        "whatsapp": phones or ["—"],
        "instagram": s.instagram_handle or "@national_interior_",
        "location": [area, serving.replace("all of ", "all ")],
    }


def _spaced(c, text, x, y, font, size, color, spacing=2.2, anchor="left"):
    width = pdfmetrics.stringWidth(text, font, size) + spacing * (len(text) - 1)
    if anchor == "right":
        x -= width
    c.setFillColor(color)
    c.setFont(font, size)
    for ch in text:
        c.drawString(x, y, ch)
        x += pdfmetrics.stringWidth(ch, font, size) + spacing


def _icon(c, kind, cx, cy, r=11):
    c.setFillColor(DARK)
    c.circle(cx, cy, r, stroke=0, fill=1)
    c.setStrokeColor(colors.white)
    c.setFillColor(colors.white)
    c.setLineWidth(1.1)
    if kind == "whatsapp":
        c.circle(cx, cy + 0.4, 5, stroke=1, fill=0)
        p = c.beginPath()
        p.moveTo(cx - 4.2, cy - 2.4)
        p.lineTo(cx - 5.6, cy - 5.4)
        p.lineTo(cx - 2.4, cy - 4.3)
        c.drawPath(p, stroke=0, fill=1)
        c.roundRect(cx - 2.1, cy - 1.8, 4.2, 4.2, 1.6, stroke=0, fill=1)
    elif kind == "instagram":
        c.roundRect(cx - 4.6, cy - 4.6, 9.2, 9.2, 2.6, stroke=1, fill=0)
        c.circle(cx, cy, 2.2, stroke=1, fill=0)
        c.circle(cx + 2.9, cy + 2.9, 0.6, stroke=0, fill=1)
    else:  # location pin
        p = c.beginPath()
        p.moveTo(cx, cy - 5.6)
        p.lineTo(cx - 3.6, cy - 0.2)
        p.lineTo(cx + 3.6, cy - 0.2)
        p.close()
        c.drawPath(p, stroke=0, fill=1)
        c.circle(cx, cy + 1.2, 3.9, stroke=0, fill=1)
        c.setFillColor(DARK)
        c.circle(cx, cy + 1.2, 1.4, stroke=0, fill=1)


def draw(c, *, serif="Times-Bold", serif_italic="Times-Italic", sans="Helvetica", sans_bold="Helvetica-Bold", contact=None):
    """Draws the full letterpad on the current page of canvas `c`."""
    contact = contact or contact_lines()
    c.saveState()

    # Top bar: dark, with a teak slanted corner on the right
    c.setFillColor(DARK)
    c.rect(0, H - 14, W, 14, stroke=0, fill=1)
    c.setFillColor(TEAK)
    p = c.beginPath()
    p.moveTo(412, H)
    p.lineTo(W, H)
    p.lineTo(W, H - 14)
    p.lineTo(396, H - 14)
    p.close()
    c.drawPath(p, stroke=0, fill=1)

    # Logo + tagline
    if _LOGO.exists():
        c.drawImage(ImageReader(str(_LOGO)), MARGIN - 4, H - 126, width=172, height=172 * 727 / 1400, mask="auto")
    right = W - MARGIN
    _spaced(c, "UPVC  ·  POLYWOOD", right, H - 62, sans, 7.2, TEAK, spacing=2.4, anchor="right")
    c.setFillColor(INK)
    c.setFont(serif, 15.5)
    c.drawRightString(right, H - 82, "Designed Around Your Home.")
    c.setFillColor(TEAK)
    c.setFont(serif_italic, 15.5)
    c.drawRightString(right, H - 101, "Built Around Your Needs.")

    # Rule: short teak segment, then a dark line
    c.setStrokeColor(DARK)
    c.setLineWidth(1.6)
    c.line(MARGIN + 86, H - 139, W - MARGIN, H - 139)
    c.setStrokeColor(TEAK)
    c.setLineWidth(3.6)
    c.line(MARGIN, H - 139, MARGIN + 86, H - 139)

    # Watermark (faint logo mark in the middle of the page)
    if _WATERMARK.exists():
        size = 300
        c.drawImage(ImageReader(str(_WATERMARK)), (W - size) / 2 - 10, (H - size) / 2 - 20, width=size, height=size, mask="auto")

    # Footer band
    c.setFillColor(SAND)
    c.rect(0, 11, W, 63, stroke=0, fill=1)
    c.setStrokeColor(TEAK)
    c.setLineWidth(0.8)
    c.line(MARGIN, 74, W - MARGIN, 74)

    def block(x, kind, label, lines):
        _icon(c, kind, x + 11, 40)
        top = 53 if len(lines) > 1 else 46
        _spaced(c, label, x + 29, top, sans, 6.4, TEAK, spacing=1.7)
        c.setFillColor(INK)
        c.setFont(sans, 9.2)
        for i, line in enumerate(lines):
            c.drawString(x + 29, top - 12.5 - i * 12, line)

    block(MARGIN, "whatsapp", "WHATSAPP", contact["whatsapp"])
    block(234, "instagram", "INSTAGRAM", [contact["instagram"]])
    block(432, "location", "LOCATION", contact["location"])

    # Bottom bar: teak slanted block on the left, dark the rest
    c.setFillColor(DARK)
    c.rect(0, 0, W, 11.5, stroke=0, fill=1)
    c.setFillColor(TEAK)
    p = c.beginPath()
    p.moveTo(0, 0)
    p.lineTo(155, 0)
    p.lineTo(170, 11.5)
    p.lineTo(0, 11.5)
    p.close()
    c.drawPath(p, stroke=0, fill=1)
    c.restoreState()


def blank_pdf(fonts) -> bytes:
    """A blank letterpad page, for printing or writing letters."""
    import io

    from reportlab.pdfgen import canvas

    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    c.setTitle("National Interior — Letterpad")
    draw(c, **fonts)
    c.showPage()
    c.save()
    return buf.getvalue()
