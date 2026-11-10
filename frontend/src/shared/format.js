export const cx = (...parts) => parts.filter(Boolean).join(' ')

export const pad2 = (n) => String(n).padStart(2, '0')

export function formatDate(value, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!value) return ''
  return new Date(value).toLocaleDateString('en-IN', opts)
}

export function formatDateTime(value) {
  if (!value) return ''
  return new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}

export function timeAgo(value) {
  if (!value) return ''
  const s = (Date.now() - new Date(value).getTime()) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`
  return formatDate(value)
}

export const formatPhone = (p) => (p && p.startsWith('+91') && p.length === 13 ? `+91 ${p.slice(3, 8)} ${p.slice(8)}` : p || '')

export const rupees = (n) => (n == null || n === '' ? '' : `₹${Number(n).toLocaleString('en-IN')}`)

/** "Label: value" → ["Label", "value"] */
export function splitPair(line) {
  const i = line.indexOf(':')
  return i === -1 ? [line, ''] : [line.slice(0, i).trim(), line.slice(i + 1).trim()]
}
