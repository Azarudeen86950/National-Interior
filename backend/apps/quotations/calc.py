"""Quotation arithmetic. Money is Decimal rounded half-up to paise; the grand total rounds to the rupee.

Within Tamil Nadu tax splits equally into CGST + SGST; for another state it is IGST.
An overall ("extra") discount is shared across lines in proportion to their value, before tax.
"""

from dataclasses import dataclass, field
from decimal import ROUND_HALF_UP, Decimal

ZERO = Decimal("0.00")
PAISA = Decimal("0.01")
RUPEE = Decimal("1")


class LineDiscountError(ValueError):
    """A line's discount is more than quantity × rate."""


class ExtraDiscountError(ValueError):
    """The overall discount is more than the quotation's value."""


def q(value) -> Decimal:
    return Decimal(value or 0).quantize(PAISA, rounding=ROUND_HALF_UP)


@dataclass
class Totals:
    subtotal: Decimal = ZERO
    discount_total: Decimal = ZERO
    taxable_total: Decimal = ZERO
    cgst_total: Decimal = ZERO
    sgst_total: Decimal = ZERO
    igst_total: Decimal = ZERO
    round_off: Decimal = ZERO
    total: Decimal = ZERO
    line_amounts: list = field(default_factory=list)  # taxable value per line, before the extra discount
    tax_by_rate: dict = field(default_factory=dict)  # rate -> (taxable, tax)

    @property
    def tax_total(self):
        return self.cgst_total + self.sgst_total + self.igst_total


def compute(items, *, tax_mode="INTRA", extra_discount=0) -> Totals:
    """items: iterable of dicts/objects with quantity, rate, discount, tax_rate."""
    get = lambda it, k: (it.get(k) if isinstance(it, dict) else getattr(it, k)) or 0  # noqa: E731
    t = Totals()
    rows = []
    for it in items:
        gross = q(Decimal(get(it, "quantity")) * Decimal(get(it, "rate")))
        disc = q(get(it, "discount"))
        if disc > gross:
            raise LineDiscountError("A line discount can't be more than the line amount.")
        taxable = gross - disc
        t.subtotal += gross
        t.discount_total += disc
        t.line_amounts.append(taxable)
        rows.append([taxable, Decimal(get(it, "tax_rate"))])

    base = sum((r[0] for r in rows), ZERO)
    extra = q(extra_discount)
    if extra > base:
        raise ExtraDiscountError("The overall discount can't be more than the total.")
    if extra and base:
        left = extra
        for i, r in enumerate(rows):
            share = left if i == len(rows) - 1 else q(extra * r[0] / base)
            r[0] -= share
            left -= share
    t.discount_total += extra

    for taxable, rate in rows:
        t.taxable_total += taxable
        if tax_mode == "NONE":
            tax = ZERO
        elif tax_mode == "INTER":
            tax = q(taxable * rate / 100)
            t.igst_total += tax
        else:
            half = q(taxable * rate / 200)
            t.cgst_total += half
            t.sgst_total += half
            tax = half * 2
        b, x = t.tax_by_rate.get(rate, (ZERO, ZERO))
        t.tax_by_rate[rate] = (b + taxable, x + tax)

    exact = t.taxable_total + t.tax_total
    t.total = exact.quantize(RUPEE, rounding=ROUND_HALF_UP).quantize(PAISA)
    t.round_off = t.total - exact
    return t


def stage_amounts(total, schedule):
    """Payment-stage amounts in whole rupees; the last stage takes the remainder so they add up exactly."""
    total = q(total)
    out, left = [], total
    for i, s in enumerate(schedule):
        if i == len(schedule) - 1:
            out.append(left)
        else:
            amt = (total * Decimal(str(s.get("percent") or 0)) / 100).quantize(RUPEE, rounding=ROUND_HALF_UP).quantize(PAISA)
            out.append(amt)
            left -= amt
    return out


_ONES ="zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
_TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()


def _below_100(n):
    return _ONES[n] if n < 20 else _TENS[n // 10] + ("-" + _ONES[n % 10] if n % 10 else "")


def _below_1000(n):
    h, r = divmod(n, 100)
    return " ".join(filter(None, [f"{_ONES[h]} hundred" if h else "", _below_100(r) if r else ""]))


def _words(n: int) -> str:
    if n < 1000:
        return _below_1000(n) if n else ""
    parts = []
    for unit, size in (("crore", 10_000_000), ("lakh", 100_000), ("thousand", 1000)):
        if n >= size:
            parts.append(f"{_words(n // size) if size == 10_000_000 else _below_100(n // size)} {unit}")
            n %= size
    if n:
        parts.append(_below_1000(n))
    return " ".join(parts)


def rupees_in_words(amount) -> str:
    """Indian numbering: 245000 → 'Rupees two lakh forty-five thousand only'."""
    amount = q(amount)
    n = int(amount)
    paise = int((amount - n) * 100)
    text = f"Rupees {_words(n) or 'zero'}"
    if paise:
        text += f" and {_below_100(paise)} paise"
    return (text + " only").replace("  ", " ")


def inr(amount, symbol="₹") -> str:
    """Indian digit grouping with 2 decimals: 1234567.5 → ₹12,34,567.50"""
    amount = q(amount)
    sign = "-" if amount < 0 else ""
    whole, frac = f"{abs(amount):.2f}".split(".")
    head, tail = whole[:-3], whole[-3:]
    groups = []
    while len(head) > 2:
        groups.insert(0, head[-2:])
        head = head[:-2]
    if head:
        groups.insert(0, head)
    return f"{sign}{symbol}{','.join([*groups, tail])}.{frac}"
