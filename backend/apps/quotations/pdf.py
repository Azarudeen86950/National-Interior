"""Renders a quotation as an A4 PDF with ReportLab (pure Python — no system libraries needed)."""

import io
import os
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.utils import timezone
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas as rl_canvas
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from . import letterpad
from .calc import inr, rupees_in_words, stage_amounts
from .services import company_block

TEAK = colors.HexColor("#A8734A")
TEAK_D = colors.HexColor("#7E5232")
SAND = colors.HexColor("#F5EDE2")
LINE = colors.HexColor("#E6D9C8")
INK = colors.HexColor("#2C241E")
MUTE = colors.HexColor("#7A6E64")
W, H = A4
MARGIN = 16 * mm

# --- fonts: a TTF with the ₹ glyph if one is available, else Helvetica with "Rs." ----------------
_FONT_DIRS = [
    Path(settings.BASE_DIR) / "assets" / "fonts",
    Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts",
    Path("/usr/share/fonts/truetype/dejavu"),
    Path("/usr/share/fonts/dejavu"),
]
_CANDIDATES = [("arial.ttf", "arialbd.ttf"), ("DejaVuSans.ttf", "DejaVuSans-Bold.ttf")]
_SERIF = [("georgia.ttf", "georgiab.ttf"), ("DejaVuSerif.ttf", "DejaVuSerif-Bold.ttf")]


def _register(name, pairs):
    for regular, bold in pairs:
        for d in _FONT_DIRS:
            r, b = d / regular, d / bold
            if r.exists() and b.exists():
                pdfmetrics.registerFont(TTFont(name, str(r)))
                pdfmetrics.registerFont(TTFont(f"{name}-Bold", str(b)))
                return True
    return False


_HAS_SANS = _register("NISans", _CANDIDATES)
_HAS_SERIF = _register("NISerif", _SERIF)
_HAS_SERIF_I = _register("NISerifI", [("georgiai.ttf", "georgiaz.ttf"), ("DejaVuSerif-Italic.ttf", "DejaVuSerif-BoldItalic.ttf")])
SANS, SANS_B = ("NISans", "NISans-Bold") if _HAS_SANS else ("Helvetica", "Helvetica-Bold")
SERIF, SERIF_B = ("NISerif", "NISerif-Bold") if _HAS_SERIF else ("Times-Roman", "Times-Bold")
SERIF_I = "NISerifI" if _HAS_SERIF_I else "Times-Italic"
RS = "₹" if _HAS_SANS else "Rs. "
FONTS = {"serif": SERIF_B, "serif_italic": SERIF_I, "sans": SANS, "sans_bold": SANS_B}


def money(v):
    return inr(v, RS)


def _style(name, **kw):
    base = {"fontName": SANS, "fontSize": 9, "leading": 12, "textColor": INK}
    base.update(kw)
    return ParagraphStyle(name, **base)


S = {
    "body": _style("body"),
    "small": _style("small", fontSize=7.8, leading=10, textColor=MUTE),
    "label": _style("label", fontName=SANS_B, fontSize=7, leading=9, textColor=TEAK, spaceAfter=2),
    "bold": _style("bold", fontName=SANS_B),
    "right": _style("right", alignment=TA_RIGHT),
    "rightb": _style("rightb", fontName=SANS_B, alignment=TA_RIGHT),
    "h": _style("h", fontName=SERIF_B, fontSize=13, leading=16, spaceBefore=4, spaceAfter=6),
    "sec": _style("sec", fontName=SANS_B, fontSize=8, leading=10, textColor=TEAK_D, spaceBefore=10, spaceAfter=4),
    "smallr": _style("smallr", fontSize=7.8, leading=10, textColor=MUTE, alignment=TA_RIGHT),
    "labelr": _style("labelr", fontName=SANS_B, fontSize=7, leading=9, textColor=TEAK, alignment=TA_RIGHT),
    "words": _style("words", fontSize=8.2, leading=11, textColor=MUTE, alignment=TA_RIGHT),
    "room": _style("room", fontName=SANS_B, fontSize=8.5, textColor=TEAK_D),
}


def esc(text):
    return (str(text or "")).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\n", "<br/>")


def P(text, style="body"):
    return Paragraph(esc(text), S[style])


def fmt_phone(p):
    d = "".join(ch for ch in p if ch.isdigit())
    return f"+91 {d[-10:-5]} {d[-5:]}" if len(d) >= 10 and (len(d) == 10 or d.startswith("91")) else p


def num(v):
    v = Decimal(v)
    return f"{v:.2f}".rstrip("0").rstrip(".") if v != v.to_integral() else f"{int(v)}"


class _NumberedCanvas(rl_canvas.Canvas):
    """Draws the header/footer on every page once the total page count is known."""

    def __init__(self, *args, quotation=None, company=None, label="Quotation", draft_text="DRAFT — NOT YET SENT", **kwargs):
        super().__init__(*args, **kwargs)
        self._saved = []
        self.q = quotation
        self.c = company
        self.label = label
        self.draft_text = draft_text
        self.contact = letterpad.contact_lines()

    def showPage(self):
        self._saved.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        total = len(self._saved)
        for state in self._saved:
            self.__dict__.update(state)
            self._decorate(total)
            super().showPage()
        super().save()

    def _decorate(self, total):
        q = self.q
        letterpad.draw(self, contact=self.contact, **FONTS)
        # draft mark: small stamp under the header rule, so the letterpad watermark stays clean
        if q.status in ("DRAFT", "CANCELLED"):
            self.saveState()
            self.setStrokeColor(colors.HexColor("#B7791F"))
            self.setFillColor(colors.HexColor("#B7791F"))
            self.setLineWidth(0.8)
            self.roundRect(W - MARGIN - 112, H - 160, 112, 15, 3, stroke=1, fill=0)
            self.setFont(SANS_B, 7.4)
            self.drawCentredString(W - MARGIN - 56, H - 155.5, "CANCELLED" if q.status == "CANCELLED" else self.draft_text)
            self.restoreState()
        # page label just above the footer band
        self.setFont(SANS, 7.2)
        self.setFillColor(MUTE)
        self.drawRightString(W - MARGIN, 80, f"{self.label} {q.number or '(draft)'}  ·  Page {self._pageNumber} of {total}")


def _grid(rows, widths, extra=()):
    t = Table(rows, colWidths=widths)
    t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 6), *extra]))
    return t


def render(quotation, kind="quotation") -> bytes:
    """A4 PDF of a quotation, or of an invoice (kind="invoice": tax invoice with payments and bank details)."""
    q = quotation
    invoice = kind == "invoice"
    c = company_block()
    label = ("Tax invoice" if q.tax_mode != "NONE" else "Invoice") if invoice else "Quotation"
    number = q.number or "DRAFT"
    items = list(q.items.all())
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=A4, leftMargin=MARGIN - 6, rightMargin=MARGIN - 6, topMargin=letterpad.BODY_TOP + 16, bottomMargin=letterpad.BODY_BOTTOM,
        title=f"{label} {number}", author=c["name"], subject=q.title,
    )
    inner = W - 2 * MARGIN
    story = []

    # --- title -------------------------------------------------------------------
    second = (("Due", getattr(q, "due_date", None)) if invoice else ("Valid till", q.valid_until))
    dates = f"Date: <b>{q.date:%d %b %Y}</b>" + (f"&nbsp;&nbsp;·&nbsp;&nbsp;{second[0]}: <b>{second[1]:%d %b %Y}</b>" if second[1] else "")
    ids = f"GSTIN {esc(c['gstin'])}" if c["gstin"] else ""
    title = _grid(
        [[
            [Paragraph(label.upper(), _style("qt", fontName=SERIF_B, fontSize=20, leading=23, textColor=TEAK_D)), Paragraph(f"<b>{esc(number)}</b>", S["body"])],
            [Paragraph(dates, _style("qd", alignment=TA_RIGHT)), Paragraph(ids, _style("qi", fontSize=7.8, textColor=MUTE, alignment=TA_RIGHT))],
        ]],
        [inner * 0.5, inner * 0.5],
        [("VALIGN", (0, 0), (-1, -1), "BOTTOM"), ("LINEBELOW", (0, 0), (-1, -1), 0.6, LINE), ("BOTTOMPADDING", (0, 0), (-1, -1), 8)],
    )
    story += [title, Spacer(1, 7 * mm)]

    # --- parties ------------------------------------------------------------------
    bill = [P("BILL TO", "label"), P(q.customer_name, "bold")]
    if q.customer_phone:
        bill.append(P(fmt_phone(q.customer_phone)))
    if q.customer_email:
        bill.append(P(q.customer_email))
    if q.customer_gstin:
        bill.append(P(f"GSTIN {q.customer_gstin}", "small"))
    site = [P("PROJECT" if invoice else "SITE / PROJECT", "label"), P(q.title, "bold")]
    if invoice and getattr(q, "quotation", None):
        site.append(P(f"Ref. quotation {q.quotation.number}", "small"))
    if q.site_address:
        site.append(P(q.site_address))
    meta = " · ".join(x for x in [q.get_business_line_display() if q.business_line else "", q.property_type] if x)
    if meta:
        site.append(P(meta, "small"))
    frm = [P("FROM", "label"), P(c["name"], "bold")]
    if c["address"]:
        frm.append(P(c["address"], "small"))
    if c["phone"]:
        frm.append(P(c["phone"], "small"))
    supply = {"INTRA": f"Place of supply: {c['state']}", "INTER": "Place of supply: outside " + c["state"], "NONE": ""}[q.tax_mode]
    if supply:
        frm.append(P(supply, "small"))
    story.append(
        _grid([[bill, site, frm]], [inner * 0.32, inner * 0.36, inner * 0.32], [("BACKGROUND", (0, 0), (-1, -1), colors.white)])
    )
    story.append(Spacer(1, 7 * mm))

    # --- items, grouped by room ------------------------------------------------------
    show_disc = any(i.discount for i in items)
    head = ["#", "Item & specification", "Qty", "Unit", "Rate", *(["Disc."] if show_disc else []), "Amount"]
    widths = [8 * mm, None, 14 * mm, 14 * mm, 24 * mm, *([22 * mm] if show_disc else []), 27 * mm]
    fixed = sum(w for w in widths if w)
    widths[1] = inner - fixed
    rows = [[Paragraph(f"<b>{h}</b>", _style(f"th{h}", fontName=SANS_B, fontSize=7.6, textColor=colors.white, alignment=TA_RIGHT if k >= 2 else TA_LEFT)) for k, h in enumerate(head)]]
    style = [
        ("BACKGROUND", (0, 0), (-1, 0), TEAK_D),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LINEBELOW", (0, 1), (-1, -1), 0.4, LINE),
    ]
    rooms = []
    for it in items:
        if it.room not in rooms:
            rooms.append(it.room)
    n = 0
    for room in rooms:
        group = [i for i in items if i.room == room]
        if room or len(rooms) > 1:
            rows.append([P(room or "Other items", "room")] + [""] * (len(head) - 1))
            style += [("SPAN", (0, len(rows) - 1), (-1, len(rows) - 1)), ("BACKGROUND", (0, len(rows) - 1), (-1, len(rows) - 1), SAND)]
        for it in group:
            n += 1
            desc = f"<b>{esc(it.description)}</b>"
            if it.specification:
                desc += f"<br/><font size=7.6 color='#7A6E64'>{esc(it.specification)}</font>"
            if it.hsn_sac:
                desc += f"<br/><font size=7 color='#9E9184'>HSN/SAC {esc(it.hsn_sac)} · GST {num(it.tax_rate)}%</font>"
            row = [P(str(n), "small"), Paragraph(desc, S["body"]), P(num(it.quantity), "right"), P(it.unit, "right"), P(money(it.rate), "right")]
            if show_disc:
                row.append(P(money(it.discount) if it.discount else "—", "right"))
            row.append(P(money(it.amount), "rightb"))
            rows.append(row)
        if len(rooms) > 1:
            sub = sum((i.amount for i in group), Decimal(0))
            rows.append([""] + [P(f"{room or 'Other items'} total", "smallr")] + [""] * (len(head) - 3) + [P(money(sub), "rightb")])
            style += [("SPAN", (1, len(rows) - 1), (len(head) - 2, len(rows) - 1))]
    t = Table(rows, colWidths=widths, repeatRows=1)
    t.setStyle(TableStyle(style))
    story.append(t)
    story.append(Spacer(1, 5 * mm))

    # --- totals -------------------------------------------------------------------
    tot = [["Subtotal", money(q.subtotal)]]
    if q.discount_total:
        tot.append(["Discount", f"– {money(q.discount_total)}"])
    tot.append(["Taxable value", money(q.taxable_total)])
    rates = sorted({it.tax_rate for it in items})
    rate_txt = "/".join(num(r) for r in rates)
    if q.tax_mode == "INTRA":
        half = "/".join(num(r / 2) for r in rates)
        tot += [[f"CGST @ {half}%", money(q.cgst_total)], [f"SGST @ {half}%", money(q.sgst_total)]]
    elif q.tax_mode == "INTER":
        tot.append([f"IGST @ {rate_txt}%", money(q.igst_total)])
    if q.round_off:
        tot.append(["Round off", money(q.round_off)])
    tot_rows = [[P(k, "right"), P(v, "right")] for k, v in tot]
    tot_rows.append([Paragraph("<b>Invoice total</b>" if invoice else "<b>Grand total</b>", _style("gt", fontName=SANS_B, fontSize=10.5, textColor=colors.white, alignment=TA_RIGHT)),
                     Paragraph(f"<b>{money(q.total)}</b>", _style("gtv", fontName=SANS_B, fontSize=10.5, textColor=colors.white, alignment=TA_RIGHT))])
    tt = Table(tot_rows, colWidths=[42 * mm, 34 * mm])
    tt.setStyle(TableStyle([
        ("BACKGROUND", (0, -1), (-1, -1), TEAK),
        ("TOPPADDING", (0, 0), (-1, -1), 3), ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ("TOPPADDING", (0, -1), (-1, -1), 6), ("BOTTOMPADDING", (0, -1), (-1, -1), 6),
        ("LINEABOVE", (0, -1), (-1, -1), 0.6, TEAK),
    ]))
    notes_col = []
    if q.notes:
        notes_col += [P("NOTE", "label"), P(q.notes)]
    block = [_grid([[notes_col or "", tt]], [inner - 78 * mm, 78 * mm]), Spacer(1, 2 * mm), P(rupees_in_words(q.total), "words")]
    if invoice and q.status == "ISSUED":
        paid_rows = [[P("Amount paid", "right"), P(money(q.amount_paid), "right")], [P("Balance due", "rightb"), P(money(q.balance), "rightb")]]
        pt = Table(paid_rows, colWidths=[42 * mm, 34 * mm])
        pt.setStyle(TableStyle([("LINEABOVE", (0, -1), (-1, -1), 0.6, LINE), ("TOPPADDING", (0, 0), (-1, -1), 3), ("BOTTOMPADDING", (0, 0), (-1, -1), 3)]))
        block += [Spacer(1, 2 * mm), _grid([["", pt]], [inner - 78 * mm, 78 * mm])]
    story.append(KeepTogether(block))

    if invoice:
        _invoice_tail(story, q, c, inner)
        doc.build(story, canvasmaker=lambda *a, **k: _NumberedCanvas(*a, quotation=q, company=c, label=label, draft_text="DRAFT — NOT ISSUED", **k))
        return buf.getvalue()

    # --- payment schedule -----------------------------------------------------------
    schedule = [s for s in (q.payment_schedule or []) if s.get("label")]
    if schedule:
        prow = [[P("Stage", "label"), P("Share", "labelr"), P("Amount", "labelr")]]
        for s, amount in zip(schedule, stage_amounts(q.total, schedule)):
            prow.append([P(s["label"]), P(f"{num(Decimal(str(s.get('percent') or 0)))}%", "right"), P(money(amount), "right")])
        pt = Table(prow, colWidths=[inner - 60 * mm, 20 * mm, 40 * mm])
        pt.setStyle(TableStyle([("LINEBELOW", (0, 0), (-1, -1), 0.4, LINE), ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 4), ("LEFTPADDING", (0, 0), (-1, -1), 0)]))
        story.append(KeepTogether([P("PAYMENT SCHEDULE", "sec"), pt]))

    # --- delivery / warranty / exclusions ----------------------------------------------
    left = []
    if q.delivery:
        left += [P("INSTALLATION TIMELINE", "sec"), P(q.delivery)]
    if q.warranty:
        left += [P("WARRANTY", "sec"), P(q.warranty)]
    right = []
    excl = [x.strip() for x in (q.exclusions or "").splitlines() if x.strip()]
    if excl:
        right += [P("NOT INCLUDED", "sec")] + [P(f"•  {x}") for x in excl]
    if left or right:
        story.append(_grid([[left or "", right or ""]], [inner / 2, inner / 2]))

    # --- terms ------------------------------------------------------------------------
    terms = [x.strip() for x in (q.terms or "").splitlines() if x.strip()]
    if terms:
        story.append(P("TERMS & CONDITIONS", "sec"))
        for k, line in enumerate(terms, 1):
            story.append(Paragraph(f"{k}.&nbsp;&nbsp;{esc(line)}", _style(f"t{k}", fontSize=8, leading=11, textColor=colors.HexColor("#4D4239"))))

    # --- signatures -------------------------------------------------------------------
    sign_col = [
        P("ACCEPTANCE", "sec"),
        Spacer(1, 12 * mm),
        _grid(
            [[P("Customer signature & date", "small"), Paragraph(f"For <b>{esc(c['name'])}</b><br/><font color='#7A6E64' size=7.8>Authorised signatory{(' · ' + esc(c['signatory'])) if c['signatory'] else ''}</font>", S["small"])]],
            [None, None],
            [("LINEABOVE", (0, 0), (0, 0), 0.6, MUTE), ("LINEABOVE", (1, 0), (1, 0), 0.6, MUTE), ("TOPPADDING", (0, 0), (-1, -1), 4), ("RIGHTPADDING", (0, 0), (0, 0), 14)],
        ),
    ]
    story.append(Spacer(1, 4 * mm))
    story.append(KeepTogether(sign_col))
    story.append(Spacer(1, 4 * mm))
    story.append(P(f"Generated on {timezone.localtime():%d %b %Y, %I:%M %p}. This is a quotation, not a tax invoice.", "small"))

    doc.build(story, canvasmaker=lambda *a, **k: _NumberedCanvas(*a, quotation=q, company=c, **k))
    return buf.getvalue()


def _invoice_tail(story, q, c, inner):
    """Bank details, terms and signature for an invoice."""
    from .models import QuotationProfile

    p = QuotationProfile.load()
    bank = [(k, v) for k, v in (
        ("Account name", p.bank_account_name or c["name"] if p.bank_account_number else ""),
        ("Bank", p.bank_name), ("Account no.", p.bank_account_number), ("IFSC", p.bank_ifsc), ("Branch", p.bank_branch), ("UPI", p.upi_id),
    ) if v]
    left = []
    if bank:
        left += [P("PAY TO", "sec")] + [Paragraph(f"<font color='#7A6E64'>{esc(k)}:</font> <b>{esc(v)}</b>", S["body"]) for k, v in bank]
    terms = [x.strip() for x in (q.terms or "").splitlines() if x.strip()]
    right = []
    if terms:
        right += [P("TERMS", "sec")] + [Paragraph(f"{k}.&nbsp;&nbsp;{esc(line)}", _style(f"it{k}", fontSize=8, leading=11, textColor=colors.HexColor("#4D4239"))) for k, line in enumerate(terms, 1)]
    if left or right:
        story.append(_grid([[left or "", right or ""]], [inner * 0.45, inner * 0.55]))
    story.append(Spacer(1, 10 * mm))
    story.append(KeepTogether([
        _grid(
            [["", Paragraph(f"For <b>{esc(c['name'])}</b><br/><font color='#7A6E64' size=7.8>Authorised signatory{(' · ' + esc(c['signatory'])) if c['signatory'] else ''}</font>", S["small"])]],
            [inner * 0.55, inner * 0.45],
            [("LINEABOVE", (1, 0), (1, 0), 0.6, MUTE), ("TOPPADDING", (0, 0), (-1, -1), 4)],
        ),
        Spacer(1, 4 * mm),
        P(f"Generated on {timezone.localtime():%d %b %Y, %I:%M %p}. This is a computer-generated invoice.", "small"),
    ]))


def render_receipt(r) -> bytes:
    """A one-page payment receipt on the letterpad."""
    c = company_block()
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=A4, leftMargin=MARGIN - 6, rightMargin=MARGIN - 6, topMargin=letterpad.BODY_TOP + 16, bottomMargin=letterpad.BODY_BOTTOM,
        title=f"Receipt {r.number}", author=c["name"],
    )
    inner = W - 2 * MARGIN
    story = [
        _grid(
            [[
                [Paragraph("PAYMENT RECEIPT", _style("rt", fontName=SERIF_B, fontSize=20, leading=23, textColor=TEAK_D)), Paragraph(f"<b>{esc(r.number)}</b>", S["body"])],
                [Paragraph(f"Date: <b>{r.date:%d %b %Y}</b>", _style("rd", alignment=TA_RIGHT)), Paragraph(f"GSTIN {esc(c['gstin'])}" if c["gstin"] else "", _style("ri", fontSize=7.8, textColor=MUTE, alignment=TA_RIGHT))],
            ]],
            [inner * 0.5, inner * 0.5],
            [("VALIGN", (0, 0), (-1, -1), "BOTTOM"), ("LINEBELOW", (0, 0), (-1, -1), 0.6, LINE), ("BOTTOMPADDING", (0, 0), (-1, -1), 8)],
        ),
        Spacer(1, 10 * mm),
        Paragraph(f"Received with thanks from <b>{esc(r.customer_name)}</b> the sum of", _style("rb", fontSize=11, leading=16)),
        Spacer(1, 3 * mm),
        Paragraph(f"<b>{money(r.amount)}</b>", _style("ra", fontName=SERIF_B, fontSize=26, leading=30, textColor=TEAK_D)),
        P(rupees_in_words(r.amount), "small"),
        Spacer(1, 8 * mm),
    ]
    rows = [("Payment mode", r.get_mode_display())]
    if r.reference:
        rows.append(("Reference", r.reference))
    rows.append(("Towards", f"Invoice {r.invoice.number} — {r.invoice.title}" if r.invoice else "Advance payment"))
    if r.invoice:
        rows.append(("Invoice total", money(r.invoice.total)))
        rows.append(("Balance after this payment", money(r.invoice.balance)))
    if r.notes:
        rows.append(("Note", r.notes))
    t = Table([[P(k, "small"), P(v, "bold")] for k, v in rows], colWidths=[50 * mm, inner - 50 * mm])
    t.setStyle(TableStyle([("LINEBELOW", (0, 0), (-1, -1), 0.4, LINE), ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, 0), (-1, -1), 6), ("LEFTPADDING", (0, 0), (-1, -1), 0)]))
    story += [t, Spacer(1, 18 * mm)]
    story.append(_grid(
        [["", Paragraph(f"For <b>{esc(c['name'])}</b><br/><font color='#7A6E64' size=7.8>Authorised signatory{(' · ' + esc(c['signatory'])) if c['signatory'] else ''}</font>", S["small"])]],
        [inner * 0.55, inner * 0.45],
        [("LINEABOVE", (1, 0), (1, 0), 0.6, MUTE), ("TOPPADDING", (0, 0), (-1, -1), 4)],
    ))

    class _R:  # the canvas only needs status and number
        status = "PAID"
        number = r.number

    doc.build(story, canvasmaker=lambda *a, **k: _NumberedCanvas(*a, quotation=_R, company=c, label="Receipt", **k))
    return buf.getvalue()
