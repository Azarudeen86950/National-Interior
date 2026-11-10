import { api } from '@/shared/api/client'

export const QUOTE_STATUS_TONE = { DRAFT: 'off', SENT: 'QUOTATION_SENT', ACCEPTED: 'WON', REJECTED: 'LOST' }

/** Opens the quotation PDF in a new tab (the request carries the login token, so it's fetched as a blob). */
export async function openPdf(quote) {
  const tab = window.open('', '_blank')
  if (tab) tab.document.write('<p style="font-family:sans-serif;padding:20px">Preparing quotation PDF…</p>')
  const res = await api.get(`/quotations/${quote.id}/pdf/`, { responseType: 'blob' })
  const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
  if (tab) tab.location.href = url
  else window.location.href = url
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export async function downloadPdf(quote) {
  const res = await api.get(`/quotations/${quote.id}/pdf/`, { params: { download: 1 }, responseType: 'blob' })
  const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `Quotation-${quote.number.replaceAll('/', '-')}.pdf`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Opens a blank National Interior letterpad (PDF) for printing letters. */
export async function openLetterpad() {
  const tab = window.open('', '_blank')
  const res = await api.get('/letterpad/', { responseType: 'blob' })
  const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
  if (tab) tab.location.href = url
  else window.location.href = url
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
