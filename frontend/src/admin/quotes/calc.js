/** Mirrors backend apps/quotations/calc.py so totals update live while editing. Works in paise to avoid float errors. */
const P = (v) => Math.round(Number(v || 0) * 100)

export function computeTotals(items, { taxMode = 'INTRA', extraDiscount = 0 } = {}) {
  let subtotal = 0
  let discount = 0
  const rows = items.map((it) => {
    const gross = Math.round(Number(it.quantity || 0) * P(it.rate))
    const disc = P(it.discount)
    subtotal += gross
    discount += disc
    return { taxable: gross - disc, rate: Number(it.tax_rate || 0) }
  })
  const lineAmounts = rows.map((r) => r.taxable)
  const base = rows.reduce((s, r) => s + r.taxable, 0)
  const extra = Math.min(P(extraDiscount), Math.max(base, 0))
  if (extra && base > 0) {
    let left = extra
    rows.forEach((r, i) => {
      const share = i === rows.length - 1 ? left : Math.round((extra * r.taxable) / base)
      r.taxable -= share
      left -= share
    })
  }
  discount += extra
  let taxable = 0
  let cgst = 0
  let sgst = 0
  let igst = 0
  rows.forEach((r) => {
    taxable += r.taxable
    if (taxMode === 'INTER') igst += Math.round((r.taxable * r.rate) / 100)
    else if (taxMode === 'INTRA') {
      const half = Math.round((r.taxable * r.rate) / 200)
      cgst += half
      sgst += half
    }
  })
  const exact = taxable + cgst + sgst + igst
  const total = Math.round(exact / 100) * 100
  const rates = [...new Set(rows.map((r) => r.rate))].sort((a, b) => a - b)
  return {
    subtotal: subtotal / 100,
    discount: discount / 100,
    taxable: taxable / 100,
    cgst: cgst / 100,
    sgst: sgst / 100,
    igst: igst / 100,
    roundOff: (total - exact) / 100,
    total: total / 100,
    lineAmounts: lineAmounts.map((x) => x / 100),
    rates,
    overDiscount: P(extraDiscount) > base || rows.some((r, i) => lineAmounts[i] < 0),
  }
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
export const rupeesInWords = (amount) => `Rupees ${words(Math.floor(Number(amount || 0))) || 'zero'} only`
