/**
 * Renders the legal pages' simple text format (edited under Website → Legal pages):
 *   "## Heading"  ·  "- bullet"  ·  **bold**  ·  a blank line starts a new paragraph
 * and fills {placeholders} from Website → Company & contact.
 */
import { Fragment } from 'react'

import { formatPhone } from '@/shared/format'

export const LEGAL_TOKENS = [
  ['business_name', 'Business name'],
  ['owner_name', 'Owner name'],
  ['address', 'Address (or area)'],
  ['phone', 'Phone (as a link)'],
  ['email', 'Email (as a link)'],
  ['contact', '“email … or call …” with whichever is set'],
]

/** Values for each placeholder, from the website settings. Links are React elements. */
export function legalValues(s, name) {
  const email = s?.email ? <a href={`mailto:${s.email}`}>{s.email}</a> : null
  const phone = s?.phone ? <a href={`tel:${s.phone.replace(/[^\d+]/g, '')}`}>{formatPhone(s.phone)}</a> : null
  const contact =
    email && phone ? (
      <>
        email {email} or call {phone}
      </>
    ) : email ? (
      <>email {email}</>
    ) : phone ? (
      <>call {phone}</>
    ) : (
      <>
        use our <a href="/contact">contact page</a>
      </>
    )
  return {
    business_name: name || s?.business_name || 'National Interior',
    owner_name: s?.owner_name || 'the owner',
    address: s?.address || s?.area || 'Coimbatore, Tamil Nadu',
    phone: phone || 'our phone number',
    email: email || 'our email',
    contact,
  }
}

/** Plain-text placeholder values (for the page intro and the browser tab). */
export function legalTextValues(s, name) {
  const email = s?.email || ''
  const phone = s?.phone ? formatPhone(s.phone) : ''
  return {
    business_name: name || s?.business_name || 'National Interior',
    owner_name: s?.owner_name || 'the owner',
    address: s?.address || s?.area || 'Coimbatore, Tamil Nadu',
    phone: phone || 'our phone number',
    email: email || 'our email',
    contact: email && phone ? `email ${email} or call ${phone}` : email ? `email ${email}` : phone ? `call ${phone}` : 'use our contact page',
  }
}

export const fillText = (text, values) => String(text || '').replace(/\{([a-z_]+)\}/g, (m, k) => values[k] ?? m)

function inline(text, values, key = '') {
  return String(text)
    .split(/(\*\*[^*]+\*\*|\{[a-z_]+\})/g)
    .filter(Boolean)
    .map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) return <b key={key + i}>{inline(part.slice(2, -2), values, `${key}${i}-`)}</b>
      const m = part.match(/^\{([a-z_]+)\}$/)
      if (m) return m[1] in values ? <Fragment key={key + i}>{values[m[1]]}</Fragment> : <mark key={key + i} title="Unknown placeholder">{part}</mark>
      return <Fragment key={key + i}>{part}</Fragment>
    })
}

/** Body text → headings, paragraphs and bullet lists. */
export function LegalBody({ text, values }) {
  const out = []
  let para = []
  let list = []
  const flushPara = () => {
    if (para.length) out.push(<p key={`p${out.length}`}>{para.flatMap((l, i) => (i ? [<br key={`br${i}`} />, ...inline(l, values, `${i}-`)] : inline(l, values, `${i}-`)))}</p>)
    para = []
  }
  const flushList = () => {
    if (list.length) out.push(<ul key={`u${out.length}`}>{list.map((l, i) => <li key={i}>{inline(l, values, `${i}-`)}</li>)}</ul>)
    list = []
  }
  for (const raw of String(text || '').replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim()
    if (!line) {
      flushPara()
      flushList()
    } else if (line.startsWith('## ')) {
      flushPara()
      flushList()
      out.push(<h2 key={`h${out.length}`}>{inline(line.slice(3), values)}</h2>)
    } else if (/^[-•*]\s+/.test(line) && !line.startsWith('**')) {
      flushPara()
      list.push(line.replace(/^[-•*]\s+/, ''))
    } else {
      flushList()
      para.push(line)
    }
  }
  flushPara()
  flushList()
  return <>{out}</>
}
