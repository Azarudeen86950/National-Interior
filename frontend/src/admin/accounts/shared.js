import { api } from '@/shared/api/client'

import { openPdfUrl } from '../components/kit'

/** Badge tone for an invoice's payment state (reuses the lead-status colours). */
export const PAY_TONE = { DRAFT: 'off', UNPAID: 'NEW', PARTLY_PAID: 'QUOTATION_SENT', PAID: 'WON', OVERDUE: 'LOST', CANCELLED: 'off' }

export const PAYMENT_FILTERS = [
  ['', 'All'],
  ['DUE', 'To collect'],
  ['OVERDUE', 'Overdue'],
  ['PARTLY_PAID', 'Partly paid'],
  ['UNPAID', 'Unpaid'],
  ['PAID', 'Paid'],
  ['DRAFT', 'Drafts'],
  ['CANCELLED', 'Cancelled'],
]

export const fileName = (prefix, number) => `${prefix}-${String(number || 'draft').replaceAll('/', '-')}.pdf`
export const invoicePdf = (inv, download) => openPdfUrl(`/invoices/${inv.id}/pdf/`, { download, filename: fileName('Invoice', inv.number) })
export const receiptPdf = (r, download) => openPdfUrl(`/receipts/${r.id}/pdf/`, { download, filename: fileName('Receipt', r.number) })

export const billingOptions = {
  queryKey: ['admin', 'billing-options'],
  queryFn: () => api.get('/billing/options/').then((r) => r.data),
  staleTime: Infinity,
}
