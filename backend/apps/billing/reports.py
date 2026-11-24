"""Ledger and reports, computed from issued invoices, receipts and expenses."""

from datetime import date, timedelta
from decimal import Decimal

from django.db.models import Count, F, Q, Sum
from django.db.models.functions import TruncMonth
from django.utils import timezone

from apps.crm.models import Lead

from .models import Expense, Invoice, PaymentMode, Receipt

ZERO = Decimal("0.00")
ISSUED = Invoice.Status.ISSUED


def _sum(qs, field):
    return qs.aggregate(s=Sum(field))["s"] or ZERO


def financial_year_start(day):
    return date(day.year if day.month >= 4 else day.year - 1, 4, 1)


# --- ledger ----------------------------------------------------------------------


def cash_book(start, end):
    """Money in (receipts) and out (expenses) in date order, with a running balance from the period's opening."""
    opening = _sum(Receipt.objects.filter(date__lt=start), "amount") - _sum(Expense.objects.filter(date__lt=start), "total")
    rows = []
    for r in Receipt.objects.filter(date__range=(start, end)).select_related("invoice"):
        rows.append({
            "date": r.date, "kind": "RECEIPT", "kind_label": "Payment received", "number": r.number, "id": r.pk,
            "party": r.customer_name, "detail": f"{r.get_mode_display()}" + (f" · {r.invoice.number}" if r.invoice else " · advance"),
            "money_in": r.amount, "money_out": ZERO, "lead": r.lead_id, "sort": (r.date, 0, r.pk),
        })
    for e in Expense.objects.filter(date__range=(start, end)):
        rows.append({
            "date": e.date, "kind": "EXPENSE", "kind_label": e.get_category_display(), "number": "", "id": e.pk,
            "party": e.vendor or "—", "detail": e.description,
            "money_in": ZERO, "money_out": e.total, "lead": e.lead_id, "sort": (e.date, 1, e.pk),
        })
    rows.sort(key=lambda r: r["sort"])
    balance = opening
    for r in rows:
        balance += r["money_in"] - r["money_out"]
        r["balance"] = balance
        del r["sort"]
    return {
        "opening": opening,
        "closing": balance,
        "total_in": sum((r["money_in"] for r in rows), ZERO),
        "total_out": sum((r["money_out"] for r in rows), ZERO),
        "rows": rows,
    }


def client_statement(lead, start, end):
    """What one client was billed (debit) and paid (credit), with the balance they owe after each entry."""
    invoices = Invoice.objects.filter(lead=lead, status=ISSUED)
    receipts = Receipt.objects.filter(lead=lead)
    opening = _sum(invoices.filter(date__lt=start), "total") - _sum(receipts.filter(date__lt=start), "amount")
    rows = []
    for i in invoices.filter(date__range=(start, end)):
        rows.append({
            "date": i.date, "kind": "INVOICE", "kind_label": "Invoice", "number": i.number, "id": i.pk, "detail": i.title,
            "debit": i.total, "credit": ZERO, "sort": (i.date, 0, i.pk),
        })
    for r in receipts.filter(date__range=(start, end)).select_related("invoice"):
        rows.append({
            "date": r.date, "kind": "RECEIPT", "kind_label": "Payment", "number": r.number, "id": r.pk,
            "detail": r.get_mode_display() + (f" · for {r.invoice.number}" if r.invoice else " · advance"),
            "debit": ZERO, "credit": r.amount, "sort": (r.date, 1, r.pk),
        })
    rows.sort(key=lambda r: r["sort"])
    balance = opening
    for r in rows:
        balance += r["debit"] - r["credit"]
        r["balance"] = balance
        del r["sort"]
    return {
        "client": {"id": lead.pk, "name": lead.name, "phone": lead.phone},
        "opening": opening,
        "closing": balance,
        "total_debit": sum((r["debit"] for r in rows), ZERO),
        "total_credit": sum((r["credit"] for r in rows), ZERO),
        "rows": rows,
    }


# --- reports ---------------------------------------------------------------------


def _aging(today):
    """Unpaid issued invoices bucketed by days past their due date."""
    buckets = [("current", "Not yet due", None, 0), ("1_30", "1–30 days late", 1, 30), ("31_60", "31–60 days late", 31, 60), ("61_90", "61–90 days late", 61, 90), ("90_plus", "Over 90 days late", 91, None)]
    out = {k: {"key": k, "label": l, "amount": ZERO, "count": 0} for k, l, _, _ in buckets}
    for inv in Invoice.objects.filter(status=ISSUED, amount_paid__lt=F("total")).only("total", "amount_paid", "due_date", "date"):
        late = (today - (inv.due_date or inv.date)).days
        key = "current" if late <= 0 else next(k for k, _, lo, hi in buckets[1:] if late >= lo and (hi is None or late <= hi))
        out[key]["amount"] += inv.total - inv.amount_paid
        out[key]["count"] += 1
    return list(out.values())


def outstanding_by_client(limit=None):
    rows = (
        Invoice.objects.filter(status=ISSUED, amount_paid__lt=F("total"))
        .values("lead", "customer_name")
        .annotate(amount=Sum(F("total") - F("amount_paid")), invoices=Count("id"))
        .order_by("-amount")
    )
    rows = rows[:limit] if limit else rows
    return [{"lead": r["lead"], "label": r["customer_name"], "amount": r["amount"], "invoices": r["invoices"]} for r in rows]


def summary(start, end):
    today = timezone.localdate()
    inv = Invoice.objects.filter(status=ISSUED, date__range=(start, end))
    rec = Receipt.objects.filter(date__range=(start, end))
    exp = Expense.objects.filter(date__range=(start, end))
    sales = inv.aggregate(
        count=Count("id"), taxable=Sum("taxable_total"), cgst=Sum("cgst_total"), sgst=Sum("sgst_total"), igst=Sum("igst_total"), total=Sum("total")
    )
    sales = {k: (v or (0 if k == "count" else ZERO)) for k, v in sales.items()}
    output_tax = sales["cgst"] + sales["sgst"] + sales["igst"]
    expenses_base = _sum(exp, "amount")
    input_tax = _sum(exp, "gst_amount")
    received = _sum(rec, "amount")
    spent = _sum(exp, "total")
    modes = dict(PaymentMode.choices)
    cats = dict(Expense.Category.choices)
    aging = _aging(today)

    monthly = {}
    for model, field, key in ((inv, "total", "invoiced"), (rec, "amount", "received"), (exp, "total", "expenses")):
        for r in model.annotate(m=TruncMonth("date")).values("m").annotate(v=Sum(field)):
            label = r["m"].strftime("%Y-%m")
            monthly.setdefault(label, {"month": label, "label": r["m"].strftime("%b %Y"), "invoiced": ZERO, "received": ZERO, "expenses": ZERO})[key] = r["v"]
    return {
        "from": start,
        "to": end,
        "sales": {**sales, "tax": output_tax},
        "gst": {
            "output": output_tax,
            "input": input_tax,
            "net_payable": output_tax - input_tax,
            "cgst": sales["cgst"],
            "sgst": sales["sgst"],
            "igst": sales["igst"],
        },
        "profit": {
            "sales_before_tax": sales["taxable"],
            "expenses_before_tax": expenses_base,
            "profit": sales["taxable"] - expenses_base,
        },
        "cash": {"received": received, "spent": spent, "net": received - spent},
        "receipts_by_mode": [
            {"key": r["mode"], "label": modes.get(r["mode"], r["mode"]), "amount": r["amount"], "count": r["count"]}
            for r in rec.values("mode").annotate(amount=Sum("amount"), count=Count("id")).order_by("-amount")
        ],
        "expenses_by_category": [
            {"key": r["category"], "label": cats.get(r["category"], r["category"]), "amount": r["amount"], "gst": r["gst"], "total": r["total"], "count": r["count"]}
            for r in exp.values("category").annotate(amount=Sum("amount"), gst=Sum("gst_amount"), total=Sum("total"), count=Count("id")).order_by("-total")
        ],
        "monthly": sorted(monthly.values(), key=lambda r: r["month"]),
        "outstanding": {
            "total": sum((r["amount"] for r in aging), ZERO),
            "aging": aging,
            "by_client": outstanding_by_client(limit=15),
        },
        "advances": _sum(Receipt.objects.filter(invoice__isnull=True), "amount"),
    }


def analytics(months_starts):
    """Money charts for Business analytics."""
    start = months_starts[0].date() if hasattr(months_starts[0], "date") else months_starts[0]
    end = timezone.localdate()
    inv = Invoice.objects.filter(status=ISSUED, date__gte=start)
    rec = Receipt.objects.filter(date__gte=start)
    exp = Expense.objects.filter(date__gte=start)
    series = {}
    for model, field, key in ((inv, "total", "invoiced"), (rec, "amount", "received"), (exp, "total", "expenses")):
        for r in model.annotate(m=TruncMonth("date")).values("m").annotate(v=Sum(field)):
            series.setdefault(r["m"].strftime("%Y-%m"), {})[key] = r["v"]
    monthly = []
    for m in months_starts:
        key = m.strftime("%Y-%m")
        row = series.get(key, {})
        monthly.append({"month": key, "label": m.strftime("%b %y"), "invoiced": row.get("invoiced") or 0, "received": row.get("received") or 0, "expenses": row.get("expenses") or 0})
    s = summary(start, end)
    return {
        "kpis": {
            "invoiced": _sum(inv, "total"),
            "received": _sum(rec, "amount"),
            "expenses": _sum(exp, "total"),
            "outstanding": s["outstanding"]["total"],
        },
        "monthly": monthly,
        "expenses_by_category": [{"label": r["label"], "amount": r["total"]} for r in s["expenses_by_category"]],
        "receipts_by_mode": [{"label": r["label"], "amount": r["amount"]} for r in s["receipts_by_mode"]],
        "top_outstanding": [{"label": r["label"], "amount": r["amount"]} for r in outstanding_by_client(limit=8)],
    }


def clients_queryset():
    """Clients = leads that were won or have been invoiced, with what they were billed, paid and still owe."""
    issued = Q(invoices__status=ISSUED)
    return (
        Lead.objects.filter(Q(status=Lead.Status.WON) | issued | Q(receipts__isnull=False))
        .distinct()
        .annotate(
            invoice_count=Count("invoices", filter=issued, distinct=True),
        )
    )


def client_totals(lead_ids):
    """{lead_id: {billed, paid, due}} — computed separately so joins don't multiply the sums."""
    billed = dict(Invoice.objects.filter(lead__in=lead_ids, status=ISSUED).values_list("lead").annotate(s=Sum("total")))
    paid = dict(Receipt.objects.filter(lead__in=lead_ids).values_list("lead").annotate(s=Sum("amount")))
    due = dict(
        Invoice.objects.filter(lead__in=lead_ids, status=ISSUED).values_list("lead").annotate(s=Sum(F("total") - F("amount_paid")))
    )
    return {i: {"billed": billed.get(i) or ZERO, "paid": paid.get(i) or ZERO, "due": due.get(i) or ZERO} for i in lead_ids}


def period(params):
    """from/to query params (YYYY-MM-DD), defaulting to this financial year to date."""
    today = timezone.localdate()

    def parse(v):
        try:
            return date.fromisoformat(v)
        except (TypeError, ValueError):
            return None

    start = parse(params.get("from")) or financial_year_start(today)
    end = parse(params.get("to")) or today
    if end < start:
        start, end = end, start
    if (end - start).days > 366 * 5:
        start = end - timedelta(days=366 * 5)
    return start, end
