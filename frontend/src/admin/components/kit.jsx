/** Building blocks shared by the list pages: pagination, section tabs, a client picker, a date-range picker, PDFs. */
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, ExternalLink, Search, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'

import { api } from '@/shared/api/client'
import { cx, formatPhone } from '@/shared/format'

export const PAGE_SIZE = 25

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

/** Page numbers to show: first, last, current ± 1, with gaps marked by null. */
function pageList(page, pages) {
  const set = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages))
  const out = []
  ;[...set]
    .sort((a, b) => a - b)
    .forEach((p, i, arr) => {
      if (i && p - arr[i - 1] > 1) out.push(null)
      out.push(p)
    })
  return out
}

/**
 * "26–50 of 132 invoices  ‹ 1 … 2 3 4 … 6 ›". Works with DRF page-number pagination (`count`) and a page size.
 * Hidden when everything fits on one page.
 */
export function Pager({ count = 0, page = 1, pageSize = PAGE_SIZE, onPage, noun = ['item', 'items'] }) {
  const pages = Math.max(1, Math.ceil(count / pageSize))
  if (!count) return null
  const from = (page - 1) * pageSize + 1
  const to = Math.min(count, page * pageSize)
  const go = (p) => {
    onPage(p)
    document.querySelector('.ad-content')?.scrollIntoView({ block: 'start', behavior: 'auto' })
  }
  return (
    <nav className="pager" aria-label="Pages">
      <span className="pager-info">
        {pages > 1 ? `${from}–${to} of ` : ''}
        <b>{count}</b> {count === 1 ? noun[0] : noun[1]}
      </span>
      {pages > 1 && (
        <div className="pager-btns">
          <button type="button" disabled={page <= 1} onClick={() => go(page - 1)} aria-label="Previous page">
            <ChevronLeft size={16} />
          </button>
          {pageList(page, pages).map((p, i) =>
            p == null ? (
              <span key={`gap${i}`} className="gap">
                …
              </span>
            ) : (
              <button type="button" key={p} className={cx(p === page && 'on')} aria-current={p === page ? 'page' : undefined} onClick={() => go(p)}>
                {p}
              </button>
            ),
          )}
          <button type="button" disabled={page >= pages} onClick={() => go(page + 1)} aria-label="Next page">
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </nav>
  )
}

/** Section header + tab bar + the active sub-page (Leads & clients, Accounts & billing). */
export function SectionLayout({ kicker, sub, tabs, base, right }) {
  const { pathname } = useLocation()
  return (
    <>
      <div className="ws-head">
        <div>
          <span className="ws-kicker">{kicker}</span>
          {sub && <p className="muted small">{sub}</p>}
        </div>
        {right}
      </div>
      <nav className="ws-tabs sec-tabs" aria-label={kicker}>
        {tabs.map(([path, text, Icon, opts = {}]) => (
          <NavLink
            key={path}
            to={path.startsWith('/') ? path : `${base}/${path}`}
            className={() => ((opts.match || ((p) => p.startsWith(path.startsWith('/') ? path : `${base}/${path}`)))(pathname) ? 'on' : '')}
          >
            <Icon size={16} />
            {text}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </>
  )
}

/**
 * Search-as-you-type picker for a lead / client. `value` is {id, name, phone} or null.
 * `clientsOnly` searches won/invoiced customers first.
 */
export function LeadPicker({ value, onChange, placeholder = 'Search a client by name or phone…', invalid, clientsOnly = false, disabled }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [hi, setHi] = useState(0)
  const search = useDebounced(q, 200)
  const box = useRef(null)
  const listId = useId()
  const { data } = useQuery({
    queryKey: ['admin', 'lead-picker', clientsOnly, search],
    queryFn: () => api.get(clientsOnly ? '/clients/' : '/crm/leads/', { params: { search: search || undefined, page_size: 8 } }).then((r) => r.data.results),
    enabled: open,
    staleTime: 30_000,
  })
  useEffect(() => {
    const off = (e) => box.current && !box.current.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', off)
    return () => document.removeEventListener('mousedown', off)
  }, [])
  const results = data || []
  const pick = (l) => {
    onChange(l ? { id: l.id, name: l.name, phone: l.phone } : null)
    setQ('')
    setOpen(false)
  }
  if (value)
    return (
      <div className={cx('lpick-chosen', disabled && 'dis')}>
        <span>
          <b>{value.name}</b> {value.phone && <span className="muted small">{formatPhone(value.phone)}</span>}
        </span>
        {!disabled && (
          <button type="button" onClick={() => pick(null)} aria-label="Clear client">
            <X size={14} />
          </button>
        )}
      </div>
    )
  return (
    <div className="lpick" ref={box}>
      <Search size={15} />
      <input
        className="ad-input"
        value={q}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-invalid={invalid ? 'true' : undefined}
        placeholder={placeholder}
        disabled={disabled}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
          setHi(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') (e.preventDefault(), setHi((h) => Math.min(h + 1, results.length - 1)))
          if (e.key === 'ArrowUp') (e.preventDefault(), setHi((h) => Math.max(h - 1, 0)))
          if (e.key === 'Enter' && open && results[hi]) (e.preventDefault(), pick(results[hi]))
          if (e.key === 'Escape') setOpen(false)
        }}
      />
      {open && (
        <ul className="lpick-list" id={listId} role="listbox">
          {!results.length ? (
            <li className="none">{data ? 'No match. Add the customer under Leads first.' : 'Searching…'}</li>
          ) : (
            results.map((l, i) => (
              <li key={l.id} role="option" aria-selected={i === hi} className={cx(i === hi && 'hi')} onMouseDown={(e) => (e.preventDefault(), pick(l))} onMouseEnter={() => setHi(i)}>
                <b>{l.name}</b>
                <span className="muted small">
                  {formatPhone(l.phone)}
                  {l.location ? ` · ${l.location}` : ''}
                </span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}

/* ---------- date ranges ---------- */
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const fyStart = (d) => new Date(d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1, 3, 1)

export function presetRange(key, now = new Date()) {
  const y = now.getFullYear()
  const m = now.getMonth()
  switch (key) {
    case 'month':
      return [iso(new Date(y, m, 1)), iso(now)]
    case 'last_month':
      return [iso(new Date(y, m - 1, 1)), iso(new Date(y, m, 0))]
    case 'quarter': {
      const q = Math.floor(((m + 9) % 12) / 3) // Indian FY quarters: Apr–Jun = Q1
      const start = new Date(fyStart(now).getFullYear(), 3 + q * 3, 1)
      return [iso(start), iso(now)]
    }
    case 'last_fy': {
      const s = fyStart(now)
      return [iso(new Date(s.getFullYear() - 1, 3, 1)), iso(new Date(s.getFullYear(), 2, 31))]
    }
    case 'all':
      return ['2000-01-01', iso(now)]
    default:
      return [iso(fyStart(now)), iso(now)]
  }
}

export const RANGE_PRESETS = [
  ['month', 'This month'],
  ['last_month', 'Last month'],
  ['quarter', 'This quarter'],
  ['fy', 'This financial year'],
  ['last_fy', 'Last financial year'],
  ['custom', 'Custom'],
]

/** Preset chips plus from/to dates. `value` = {preset, from, to}. */
export function DateRange({ value, onChange, presets = RANGE_PRESETS }) {
  const [err, setErr] = useState('')
  return (
    <div className="drange">
      <select className="ad-input" value={value.preset} aria-label="Period" onChange={(e) => {
        const preset = e.target.value
        if (preset === 'custom') onChange({ ...value, preset })
        else {
          const [from, to] = presetRange(preset)
          onChange({ preset, from, to })
        }
      }}>
        {presets.map(([k, l]) => (
          <option key={k} value={k}>
            {l}
          </option>
        ))}
      </select>
      {value.preset === 'custom' && (
        <>
          <input type="date" className="ad-input" aria-label="From" value={value.from} max={value.to} onChange={(e) => {
            if (e.target.value && value.to && e.target.value > value.to) return setErr('“From” must be on or before “To”.')
            setErr('')
            onChange({ ...value, from: e.target.value })
          }} />
          <span className="muted small">to</span>
          <input type="date" className="ad-input" aria-label="To" value={value.to} min={value.from} onChange={(e) => {
            if (e.target.value && value.from && e.target.value < value.from) return setErr('“To” must be on or after “From”.')
            setErr('')
            onChange({ ...value, to: e.target.value })
          }} />
        </>
      )}
      {err && <span className="ferr-inline" role="alert">{err}</span>}
    </div>
  )
}

export const useRange = (preset = 'fy') => {
  const [from, to] = presetRange(preset)
  return useState({ preset, from, to })
}

/* ---------- PDFs (fetched with the login token, so opened as blobs) ---------- */
export async function openPdfUrl(url, { download, filename } = {}) {
  const tab = download ? null : window.open('', '_blank')
  if (tab) tab.document.write('<p style="font-family:sans-serif;padding:20px">Preparing PDF…</p>')
  try {
    const res = await api.get(url, { params: download ? { download: 1 } : undefined, responseType: 'blob' })
    const blob = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
    if (download) {
      const a = document.createElement('a')
      a.href = blob
      a.download = filename || 'document.pdf'
      document.body.appendChild(a)
      a.click()
      a.remove()
    } else if (tab) tab.location.href = blob
    else window.location.href = blob
    setTimeout(() => URL.revokeObjectURL(blob), 60_000)
  } catch (e) {
    tab?.close()
    throw e
  }
}

export function ExtLink({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="link-ext">
      {children} <ExternalLink size={12} />
    </a>
  )
}
