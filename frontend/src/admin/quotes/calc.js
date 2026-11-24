/**
 * Mirrors backend apps/quotations/calc.py so totals update live while editing.
 * All arithmetic is in whole paise (integers) with round-half-up, exactly like Python's Decimal ROUND_HALF_UP,
 * so the editor, the saved quotation and the PDF always agree to the paisa.
 */
const P = (v) => Math.round(Number(v || 0) * 100) // rupees (≤ 2 decimals) → paise
const H = (v) => Math.round(Number(v || 0) * 100) // quantity (≤ 2 decimals) → hundredths
/** Integer division a / b rounded half-up (a ≥ 0, b > 0). */
const divHalfUp = (a, b) => Math.floor((2 * a + b) / (2 * b))

export function computeTotals(items, { taxMode = 'INTRA', extraDiscount = 0 } = {}) {
  let subtotal = 0
  let discount = 0
  const rows = items.map((it) => {
    const gross = divHalfUp(H(it.quantity) * P(it.rate), 100) // hundredths × paise → paise
    const disc = P(it.discount)
    subtotal += gross
    discount += disc
    return { taxable: gross - disc, rate: Number(it.tax_rate || 0) }
  })
  const lineAmounts = rows.map((r) => r.taxable)
  const lineOver = rows.some((r) => r.taxable < 0)
  const base = rows.reduce((s, r) => s + r.taxable, 0)
  const extraAsked = P(extraDiscount)
  const extraOver = extraAsked > Math.max(base, 0)
  const extra = Math.min(extraAsked, Math.max(base, 0))
  if (extra && base > 0) {
    // Shared across lines in proportion to their value; the last line takes the remainder.
    let left = extra
    rows.forEach((r, i) => {
      const share = i === rows.length - 1 ? left : divHalfUp(extra * Math.max(r.taxable, 0), base)
      r.taxable -= share
      left -= share
    })
  }
  discount += extra
  let taxable = 0
  let cgst = 0
  let sgst = 0
  let igst = 0
  const pos = (n) => Math.max(n, 0)
  rows.forEach((r) => {
    taxable += r.taxable
    // rate may be fractional (e.g. 0.25): scale by 100 to keep integers
    const rate100 = Math.round(r.rate * 100)
    if (taxMode === 'INTER') igst += divHalfUp(pos(r.taxable) * rate100, 10000)
    else if (taxMode === 'INTRA') {
      const half = divHalfUp(pos(r.taxable) * rate100, 20000)
      cgst += half
      sgst += half
    }
  })
  const exact = taxable + cgst + sgst + igst
  const total = exact >= 0 ? divHalfUp(exact, 100) * 100 : -divHalfUp(-exact, 100) * 100
  const rates = [...new Set(rows.map((r) => r.rate))].sort((a, b) => a - b)
  return {
    subtotal: subtotal / 100,
    discount: discount / 100,
    itemDiscount: (discount - extra) / 100,
    taxable: taxable / 100,
    cgst: cgst / 100,
    sgst: sgst / 100,
    igst: igst / 100,
    roundOff: (total - exact) / 100,
    total: total / 100,
    lineAmounts: lineAmounts.map((x) => x / 100),
    rates,
    lineOver,
    extraOver,
    overDiscount: lineOver || extraOver,
  }
}

/** Payment-stage amounts in whole rupees, the last stage taking the remainder — same as calc.stage_amounts. */
export function stageAmounts(total, schedule) {
  const t = P(total)
  let left = t
  return schedule.map((s, i) => {
    if (i === schedule.length - 1) return left / 100
    const amt = divHalfUp(t * Math.round(Number(s.percent || 0) * 100), 1000000) * 100
    left -= amt
    return amt / 100
  })
}

export const inr = (n, decimals = 2) =>
  `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ')
const TENS = '_ _ twenty thirty forty fifty sixty seventy eighty ninety'.split(' ')
const b100 = (n) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ''))
const b1000 = (n) => [Math.floor(n / 100) ? `${ONES[Math.floor(n / 100)]} hundred` : '', n % 100 ? b100(n % 100) : ''].filter(Boolean).join(' ')
function words(n) {
  if (n < 1000) return n ? b1000(n) : ''
  const parts = []
  for (const [unit, size] of [['crore', 1e7], ['lakh', 1e5], ['thousand', 1e3]]) {
    if (n >= size) {
      parts.push(`${size === 1e7 ? words(Math.floor(n / size)) : b100(Math.floor(n / size))} ${unit}`)
      n %= size
    }
  }
  if (n) parts.push(b1000(n))
  return parts.join(' ')
}
export function rupeesInWords(amount) {
  const n = Number(amount || 0)
  const text = `Rupees ${words(Math.floor(Math.abs(n))) || 'zero'} only`
  return n < 0 ? `Minus ${text.toLowerCase()}` : text
}
