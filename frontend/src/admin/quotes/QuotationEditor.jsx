import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, ArrowDown, ArrowLeft, ArrowUp, ChevronDown, Copy, Download, Eye, Plus, Save, Sparkles, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'

import { api, apiErrorMessage } from '@/shared/api/client'
import { cx } from '@/shared/format'
import { decimals, email, gstin, maxLen, name, number, onOrAfter, phone, required, useValidation, validate } from '@/shared/validate'

import { invoicePdf } from '../accounts/shared'
import { LeadPicker } from '../components/kit'
import { QuickChips } from '../components/leadKit'
import { Badge, Btn, Empty, Field, Loading, useToast } from '../components/ui'
import { BUSINESS_LINES } from '../labels'
import { downloadPdf, openPdf, QUOTE_STATUS_TONE } from './api'
import { computeTotals, inr, rupeesInWords, stageAmounts } from './calc'

const GST_RATES = [0, 5, 12, 18, 28]
let keySeq = 1
const blankItem = (room = '', extra = {}) => ({ key: keySeq++, room, description: '', specification: '', hsn_sac: '', quantity: '1', unit: 'nos', rate: '', discount: '0', tax_rate: '18', ...extra })

/* ---------- validation ---------- */
const QUOTE_RULES = {
  customer_name: [required('Enter the customer’s name.'), name, maxLen(160)],
  customer_phone: [phone, maxLen(20)],
  customer_email: [email, maxLen(254)],
  customer_gstin: [gstin],
  site_address: [maxLen(500)],
  title: [required('Give the quotation a project title.'), maxLen(200)],
  property_type: [maxLen(60)],
  date: [required('Pick the quotation date.')],
  valid_until: [onOrAfter('date', 'Valid-till date can’t be before the quotation date.')],
  extra_discount: [number({ min: 0, max: 999999999999, label: 'an amount in rupees' }), decimals(2)],
  delivery: [maxLen(240)],
  warranty: [maxLen(240)],
  exclusions: [maxLen(3000)],
  terms: [maxLen(6000)],
  notes: [maxLen(2000)],
}
const INVOICE_RULES = {
  ...Object.fromEntries(Object.entries(QUOTE_RULES).filter(([k]) => !['valid_until', 'delivery', 'warranty', 'exclusions'].includes(k))),
  title: [required('Give the invoice a project title.'), maxLen(200)],
  date: [required('Pick the invoice date.')],
  due_date: [onOrAfter('date', 'The due date can’t be before the invoice date.')],
}
const ITEM_RULES = {
  description: [required('Add the item name, or remove this row.'), maxLen(300)],
  specification: [maxLen(300)],
  quantity: [required('Enter a quantity.'), number({ min: 0.01, max: 99999999, label: 'a quantity' }), decimals(2)],
  rate: [required('Enter a rate (0 for a free item).'), number({ min: 0, max: 9999999999, label: 'a rate' }), decimals(2)],
  discount: [
    number({ min: 0, label: 'a discount' }),
    decimals(2),
    (v, it) => (Number(v || 0) > Number(it.quantity || 0) * Number(it.rate || 0) ? 'Discount can’t be more than quantity × rate.' : ''),
  ],
}
/** A row counts once anything is typed into it; untouched blank rows are skipped on save. */
const touched = (it) => it.description.trim() || it.specification.trim() || Number(it.rate) > 0

/** Item rows and payment stages, which a flat field schema can't express. */
function checkLines(items, schedule) {
  const out = { items: {}, schedule: '', general: '' }
  items.filter(touched).forEach((it) => {
    const e = validate(it, ITEM_RULES)
    if (Object.keys(e).length) out.items[it.key] = e
  })
  if (!items.some((it) => it.description.trim())) out.general = 'Add at least one item.'
  if (schedule.length) {
    if (schedule.some((s) => !String(s.label || '').trim())) out.schedule = 'Give every payment stage a name, or remove it.'
    else if (schedule.some((s) => !(Number(s.percent) > 0 && Number(s.percent) <= 100))) out.schedule = 'Each stage must be between 1% and 100%.'
    else if (schedule.some((s) => !/^\d+(\.\d{1,2})?$/.test(String(s.percent)))) out.schedule = 'Use at most 2 decimal places in percentages.'
    else if (Math.round(schedule.reduce((t, s) => t + Number(s.percent || 0), 0) * 100) !== 10000) out.schedule = 'Payment stages must add up to 100%.'
  }
  return out
}

/** Which section each header field lives in, so the section bar can count errors. */
const QUOTE_SECTIONS = [
  ['customer', 'Customer', ['customer_name', 'customer_phone', 'customer_email', 'customer_gstin', 'site_address']],
  ['project', 'Project', ['title', 'business_line', 'property_type', 'tax_mode', 'date', 'valid_until']],
  ['items', 'Items', []],
  ['payment', 'Payment', []],
  ['terms', 'Terms', ['delivery', 'warranty', 'exclusions', 'terms', 'notes']],
]
const INVOICE_SECTIONS = [
  ['customer', 'Customer', ['customer_name', 'customer_phone', 'customer_email', 'customer_gstin', 'site_address']],
  ['project', 'Project', ['title', 'business_line', 'property_type', 'tax_mode', 'date', 'due_date']],
  ['items', 'Items', []],
  ['terms', 'Terms', ['terms', 'notes']],
]
/** What differs between a quotation and an invoice. */
const KINDS = {
  quotation: { noun: 'quotation', Noun: 'Quotation', api: '/quotations/', rules: QUOTE_RULES, sections: QUOTE_SECTIONS },
  invoice: { noun: 'invoice', Noun: 'Invoice', api: '/invoices/', rules: INVOICE_RULES, sections: INVOICE_SECTIONS },
}

const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return ''
  d.setDate(d.getDate() + n)
  const pad = (x) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Section heading with its number and a short line of help. */
function SecHead({ n, title, sub, errors = 0, right }) {
  return (
    <div className="qe2-sech">
      <span className={cx('qe2-num', errors > 0 && 'bad')}>{errors > 0 ? '!' : n}</span>
      <div>
        <h2>{title}</h2>
        {sub && <p className="muted small">{sub}</p>}
      </div>
      {right && <div className="qe2-sech-r">{right}</div>}
    </div>
  )
}

/** Room name, edited locally and committed on blur/Enter so typing doesn't remount the room. */
function RoomName({ value, others, onCommit }) {
  const [draft, setDraft] = useState(value)
  const [err, setErr] = useState('')
  useEffect(() => setDraft(value), [value])
  const commit = () => {
    const next = draft.trim().replace(/\s+/g, ' ')
    if (next === value) return setErr('')
    if (next.length > 80) return setErr('Keep it under 80 characters.')
    if (others.some((o) => o.toLowerCase() === next.toLowerCase())) {
      setErr(`There is already a “${next}” group — pick another name.`)
      return
    }
    setErr('')
    onCommit(next)
  }
  return (
    <div className="qe2-roomname">
      <input
        value={draft}
        maxLength={80}
        placeholder="Room / area"
        aria-label="Room name"
        aria-invalid={err ? 'true' : undefined}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            e.currentTarget.blur()
          }
          if (e.key === 'Escape') {
            setDraft(value)
            setErr('')
          }
        }}
      />
      {err && (
        <span className="ferr-inline" role="alert">
          {err}
        </span>
      )}
    </div>
  )
}

export default function QuotationEditor({ kind = 'quotation' }) {
  const K = KINDS[kind]
  const inv = kind === 'invoice'
  const SECTIONS = K.sections
  const termsKeys = SECTIONS.find(([id]) => id === 'terms')[2]
  const params = useParams()
  const [sp] = useSearchParams()
  const qid = inv ? params.iid : params.qid
  const leadId = inv ? sp.get('lead') : params.id
  const fromQuote = inv ? sp.get('quotation') : null
  const nav = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const isNew = !qid

  const { data: options } = useQuery({ queryKey: ['admin', 'quote-options'], queryFn: () => api.get('/quotation-options/').then((r) => r.data), staleTime: Infinity })
  const { data: source, isLoading, isError } = useQuery({
    queryKey: ['admin', kind, qid || `new-${leadId}-${fromQuote}`],
    queryFn: () => (isNew ? api.get(`${K.api}defaults/`, { params: { lead: leadId || undefined, quotation: fromQuote || undefined } }) : api.get(`${K.api}${qid}/`)).then((r) => r.data),
    refetchOnMount: 'always',
  })

  const [f, setF] = useState(null)
  const [items, setItems] = useState([])
  const [newRoom, setNewRoom] = useState('')
  const [newRoomErr, setNewRoomErr] = useState('')
  const [openLib, setOpenLib] = useState({})
  const [termsOpen, setTermsOpen] = useState(false)
  const [dirty, setDirty] = useState(false)
  const sentKeys = useRef([])
  const v = useValidation(K.rules)
  const [lineErr, setLineErr] = useState({ items: {}, schedule: '', general: '' })
  useEffect(() => {
    if (!source) return
    setF({ ...source })
    setItems(source.items?.length ? source.items.map((it) => ({ ...it, key: keySeq++ })) : (source.rooms || ['Kitchen']).map((r) => blankItem(r)))
    if (inv && source.status && source.status !== 'DRAFT') nav(`/admin/accounts/invoices/${source.id}`, { replace: true })
    setDirty(false)
  }, [source])

  // Leaving with unsaved edits asks first (browser close / reload).
  useEffect(() => {
    if (!dirty) return
    const warn = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [dirty])

  const totals = useMemo(() => computeTotals(items, { taxMode: f?.tax_mode, extraDiscount: f?.extra_discount }), [items, f?.tax_mode, f?.extra_discount])
  const rooms = useMemo(() => [...new Set(items.map((i) => i.room))], [items])
  const schedule = f?.payment_schedule || []
  const stageAmts = useMemo(() => stageAmounts(totals.total, schedule), [totals.total, schedule])
  const schedulePct = Math.round(schedule.reduce((s, r) => s + Number(r.percent || 0), 0) * 100) / 100

  const save = useMutation({
    mutationFn: async ({ then }) => {
      const sent = items.filter((it) => it.description.trim())
      sentKeys.current = sent.map((it) => it.key)
      const body = {
        ...Object.fromEntries(
          [
            'customer_name', 'customer_phone', 'customer_email', 'customer_gstin', 'site_address', 'title', 'business_line', 'property_type',
            'date', 'tax_mode', 'extra_discount', 'terms', 'notes',
            ...(inv ? [] : ['payment_schedule', 'delivery', 'warranty', 'exclusions']),
          ].map((k) => [k, typeof f[k] === 'string' ? f[k].trim() : (f[k] ?? '')]),
        ),
        ...(inv ? { due_date: f.due_date || null, quotation: f.quotation || null } : { valid_until: f.valid_until || null }),
        extra_discount: f.extra_discount || 0,
        lead: inv ? f.lead || null : isNew ? Number(leadId) : f.lead,
        items: sent.map(({ key, id, amount, ...it }) => ({
          ...it,
          description: it.description.trim(),
          specification: it.specification.trim(),
          quantity: it.quantity || 1,
          rate: it.rate || 0,
          discount: it.discount || 0,
        })),
      }
      const res = isNew ? await api.post(K.api, body) : await api.patch(`${K.api}${qid}/`, body)
      return { quote: res.data, then }
    },
    onSuccess: async ({ quote, then }) => {
      setDirty(false)
      qc.invalidateQueries({ queryKey: ['admin'] })
      toast(inv ? 'Draft invoice saved' : `Quotation ${quote.number} saved`)
      if (inv) {
        if (then) await invoicePdf(quote, then === 'download')
        nav(`/admin/accounts/invoices/${quote.id}`, { replace: isNew })
        return
      }
      if (isNew) nav(`/admin/accounts/quotations/${quote.id}`, { replace: true })
      if (then === 'view') await openPdf(quote)
      if (then === 'download') await downloadPdf(quote)
    },
    onError: (e) => {
      // Item errors come back as a list (one entry per saved row) or a single message.
      const data = e.response?.status === 400 ? e.response.data : null
      if (Array.isArray(data?.items)) {
        const byKey = {}
        data.items.forEach((row, i) => {
          if (row && typeof row === 'object' && !Array.isArray(row) && Object.keys(row).length)
            byKey[sentKeys.current[i]] = Object.fromEntries(Object.entries(row).map(([k, m]) => [k, Array.isArray(m) ? m[0] : String(m)]))
        })
        const msg = data.items.find((x) => typeof x === 'string')
        setLineErr((x) => ({ ...x, items: byKey, general: msg || '' }))
      }
      if (v.fromServer(e) || Array.isArray(data?.items)) toast('Please fix the highlighted fields.', 'bad')
      else toast(apiErrorMessage(e), 'bad')
    },
  })

  /** Validates the header fields, item rows and payment schedule; saves only when all pass. */
  const trySave = (then) => {
    const lines = checkLines(items, inv ? [] : f.payment_schedule || [])
    const extra = totals.extraOver ? { extra_discount: `The discount is more than the ${K.noun}’s value.` } : {}
    setLineErr(lines)
    const headerOk = v.check(f, extra)
    const linesOk = !Object.keys(lines.items).length && !lines.schedule && !lines.general
    if (!headerOk || !linesOk) {
      toast(lines.general || lines.schedule || 'Please fix the highlighted fields.', 'bad')
      // Terms are collapsed by default; open them if that's where a problem is, so the field can be focused.
      const headerErrs = validate(f, K.rules)
      if (termsKeys.some((k) => headerErrs[k])) setTermsOpen(true)
      if (headerOk) requestAnimationFrame(() => document.querySelector('.qe2 [aria-invalid="true"]')?.focus())
      return
    }
    save.mutate({ then })
  }
  const clearItem = (key, field) =>
    setLineErr((x) => (x.items[key]?.[field] ? { ...x, items: { ...x.items, [key]: Object.fromEntries(Object.entries(x.items[key]).filter(([k]) => k !== field)) } } : x))

  if (isLoading || !f || !options) return isError ? <Empty>{K.Noun} not found.</Empty> : <Loading />

  /* ---------- edits ---------- */
  const put = (k) => (val) => {
    setF((x) => ({ ...x, [k]: val }))
    setDirty(true)
    v.clear(k)
    if (k === 'payment_schedule') setLineErr((x) => ({ ...x, schedule: '' }))
  }
  const set = (k) => (e) => put(k)(e.target.value)
  const setItems2 = (fn) => {
    setItems(fn)
    setDirty(true)
  }
  const setItem = (key, patch) => {
    setItems2((xs) => xs.map((it) => (it.key === key ? { ...it, ...patch } : it)))
    Object.keys(patch).forEach((field) => clearItem(key, field))
    if ('discount' in patch || 'rate' in patch || 'quantity' in patch) clearItem(key, 'discount')
    if (patch.description) setLineErr((x) => ({ ...x, general: '' }))
  }
  const moveItem = (key, d) =>
    setItems2((xs) => {
      const i = xs.findIndex((x) => x.key === key)
      const j = i + d
      if (j < 0 || j >= xs.length || xs[j].room !== xs[i].room) return xs
      const next = [...xs]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
  const insertInRoom = (room, item) =>
    setItems2((xs) => {
      const last = xs.map((x) => x.room).lastIndexOf(room)
      const next = [...xs]
      next.splice(last + 1, 0, item)
      return next
    })
  const addFromLibrary = (room, lib) => {
    const empty = items.find((it) => it.room === room && !it.description.trim())
    const patch = { description: lib.description, specification: lib.specification, unit: lib.unit, tax_rate: '18' }
    if (empty) setItem(empty.key, patch)
    else insertInRoom(room, blankItem(room, patch))
    setLineErr((x) => ({ ...x, general: '' }))
  }
  const renameRoom = (from, to) => setItems2((xs) => xs.map((it) => (it.room === from ? { ...it, room: to } : it)))
  const removeRoom = (room) => {
    const filled = items.filter((it) => it.room === room && touched(it)).length
    if (filled && !window.confirm(`Remove ${room || 'this group'} and its ${filled} item${filled > 1 ? 's' : ''}?`)) return
    setItems2((xs) => xs.filter((it) => it.room !== room))
  }
  const addRoom = (room) => {
    const r = room.trim().replace(/\s+/g, ' ')
    if (!r) return
    if (r.length > 80) return setNewRoomErr('Keep it under 80 characters.')
    if (rooms.some((x) => x.toLowerCase() === r.toLowerCase())) return setNewRoomErr(`“${r}” is already in the quotation.`)
    setItems2((xs) => [...xs, blankItem(r)])
    setOpenLib((o) => ({ ...o, [r]: true }))
    setNewRoom('')
    setNewRoomErr('')
  }
  const libFor = (room) => options.items[room] || []
  const setStage = (i, patch) => put('payment_schedule')(schedule.map((s, k) => (k === i ? { ...s, ...patch } : s)))
  const locked = f.status && f.status !== 'DRAFT'

  /* ---------- section error counts (drive the section bar and the "to fix" list) ---------- */
  const secErrors = {
    ...Object.fromEntries(SECTIONS.map(([id, , keys]) => [id, keys.filter((k) => v.errors[k]).length])),
    items: Object.keys(lineErr.items).length + (lineErr.general ? 1 : 0) + (inv && v.errors.extra_discount ? 1 : 0),
    ...(inv ? {} : { payment: (lineErr.schedule ? 1 : 0) + (v.errors.extra_discount ? 1 : 0) }),
  }
  const totalErrors = Object.values(secErrors).reduce((a, b) => a + b, 0)
  const filledCount = items.filter((i) => i.description.trim()).length
  const jump = (id) => document.getElementById(`qe-${id}`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })

  const actions = (
    <>
      <Btn kind="pri" icon={Save} disabled={save.isPending} onClick={() => trySave(null)}>
        {save.isPending ? 'Saving…' : 'Save'}
      </Btn>
      <Btn icon={Eye} disabled={save.isPending} onClick={() => trySave('view')}>
        Save & view PDF
      </Btn>
      <Btn icon={Download} disabled={save.isPending} onClick={() => trySave('download')}>
        Save & download
      </Btn>
    </>
  )

  return (
    <div className="qe2">
      {inv ? (
        <Link to={isNew ? '/admin/accounts/invoices' : `/admin/accounts/invoices/${qid}`} className="qe2-back muted small">
          <ArrowLeft size={14} /> {isNew ? 'All invoices' : 'Back to the invoice'}
        </Link>
      ) : (
        <Link to={f.lead ? `/admin/leads/${f.lead}?tab=quotations` : '/admin/accounts/quotations'} className="qe2-back muted small">
          <ArrowLeft size={14} /> {f.lead ? 'Back to the lead' : 'All quotations'}
        </Link>
      )}
      <header className="qe2-head">
        <div>
          <div className="qe2-kicker">
            {isNew || inv ? <Badge tone="off">{isNew ? 'New draft' : 'Draft'}</Badge> : <Badge tone={QUOTE_STATUS_TONE[f.status]}>{f.status_label}</Badge>}
            {inv && f.quotation_number && <span className="small muted">From quotation {f.quotation_number}</span>}
            {f.revision_number && <span className="small muted">Revision of {f.revision_number}</span>}
            {dirty && <span className="small qe2-unsaved">Unsaved changes</span>}
          </div>
          <h1>{inv ? (isNew ? 'New invoice' : 'Edit draft invoice') : isNew ? 'New quotation' : `Quotation ${f.number}`}</h1>
          <p className="muted">
            {f.customer_name
              ? `For ${f.customer_name}${f.title ? ` · ${f.title}` : ''}`
              : inv
                ? 'Pick the client (or type the customer), add the items, then save the draft. It gets its number when you issue it.'
                : 'Details are filled in from the lead — check them, add the items, then save.'}
          </p>
        </div>
      </header>
      {locked && (
        <div className="qe-warn">
          This quotation has been {f.status_label.toLowerCase()}. You can still correct it, but for a new offer use <b>Make a revision</b> on the enquiry’s Quotations tab.
        </div>
      )}

      <nav className="qe2-steps" aria-label={`${K.Noun} sections`}>
        {SECTIONS.map(([id, label], i) => (
          <button type="button" key={id} onClick={() => jump(id)} className={cx(secErrors[id] > 0 && 'bad')}>
            <span className="n">{secErrors[id] > 0 ? secErrors[id] : i + 1}</span>
            {label}
            {id === 'items' && filledCount > 0 && <span className="c">{filledCount}</span>}
          </button>
        ))}
      </nav>

      <div className="qe2-grid">
        <div className="qe2-main">
          {/* 1 — Customer */}
          <section className="ad-card qe2-sec" id="qe-customer">
            <SecHead n={1} title="Customer & site" sub={inv ? 'Who you are billing. Pick the client to link this invoice to their account.' : 'Who the quotation is for. Filled in from the lead.'} errors={secErrors.customer} />
            <div className="qe2-fields">
              {inv && (
                <div className="span2">
                  <Field label="Client" hint="Links the invoice to the client’s ledger and payments.">
                    <LeadPicker
                      value={f.lead ? { id: f.lead, name: f.lead_name || f.customer_name, phone: f.lead_phone || f.customer_phone } : null}
                      onChange={(c) => {
                        put('lead')(c?.id || null)
                        if (c) {
                          setF((x) => ({ ...x, lead_name: c.name, lead_phone: c.phone, customer_name: x.customer_name || c.name, customer_phone: x.customer_phone || c.phone }))
                          v.clear('customer_name')
                        }
                      }}
                    />
                  </Field>
                </div>
              )}
              <Field label="Customer name *" error={v.errors.customer_name}>
                <input required maxLength={160} value={f.customer_name} onChange={set('customer_name')} autoComplete="off" />
              </Field>
              <Field label="Phone" error={v.errors.customer_phone}>
                <input maxLength={20} inputMode="tel" value={f.customer_phone} onChange={set('customer_phone')} placeholder="+91 98765 43210" />
              </Field>
              <Field label="Email" error={v.errors.customer_email}>
                <input type="email" maxLength={254} value={f.customer_email} onChange={set('customer_email')} placeholder="customer@example.com" />
              </Field>
              <Field label="Customer GSTIN (optional)" hint="Only for business customers." error={v.errors.customer_gstin}>
                <input value={f.customer_gstin} onChange={(e) => put('customer_gstin')(e.target.value.toUpperCase().replace(/\s/g, ''))} maxLength={15} placeholder="33ABCDE1234F1Z5" />
              </Field>
              <div className="span2">
                <Field label="Site address" error={v.errors.site_address}>
                  <textarea rows={2} maxLength={500} value={f.site_address} onChange={set('site_address')} placeholder="Door no., street, area, city, PIN" />
                </Field>
              </div>
            </div>
          </section>

          {/* 2 — Project */}
          <section className="ad-card qe2-sec" id="qe-project">
            <SecHead n={2} title="Project" sub={inv ? 'Title, material, tax and due date.' : 'Title, material, tax and validity.'} errors={secErrors.project} />
            <div className="qe2-fields">
              <div className="span2">
                <Field label="Project title *" hint='Shown on the PDF, e.g. "UPVC kitchen & 2 wardrobes — 3BHK"' error={v.errors.title}>
                  <input required maxLength={200} value={f.title} onChange={set('title')} />
                </Field>
              </div>
              <Field label="Material">
                <div className="qe2-seg" role="radiogroup" aria-label="Material">
                  {BUSINESS_LINES.map(([k, l]) => (
                    <button type="button" role="radio" aria-checked={f.business_line === k} key={k} className={f.business_line === k ? 'on' : ''} onClick={() => put('business_line')(f.business_line === k ? '' : k)}>
                      {l.replace(' Works', '')}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Property" error={v.errors.property_type}>
                <input maxLength={60} value={f.property_type} onChange={set('property_type')} placeholder="e.g. 3BHK apartment" />
              </Field>
              <div className="span2">
                <Field label="GST" hint={f.tax_mode === 'INTRA' ? 'Customer in your state: tax splits into CGST + SGST.' : f.tax_mode === 'INTER' ? 'Customer in another state: IGST.' : 'No GST is added to this quotation.'}>
                  <div className="qe2-seg" role="radiogroup" aria-label="GST">
                    {options.tax_modes.map(([k, l]) => (
                      <button type="button" role="radio" aria-checked={f.tax_mode === k} key={k} className={f.tax_mode === k ? 'on' : ''} onClick={() => put('tax_mode')(k)}>
                        {l}
                      </button>
                    ))}
                  </div>
                </Field>
              </div>
              <Field label={`${K.Noun} date *`} error={v.errors.date}>
                <input type="date" required value={f.date || ''} onChange={set('date')} />
              </Field>
              {inv ? (
                <Field label="Due date" error={v.errors.due_date}>
                  <input type="date" min={f.date || undefined} value={f.due_date || ''} onChange={set('due_date')} />
                </Field>
              ) : (
                <Field label="Valid till" error={v.errors.valid_until}>
                  <input type="date" min={f.date || undefined} value={f.valid_until || ''} onChange={set('valid_until')} />
                </Field>
              )}
              <div className="span2">
                {inv ? (
                  <QuickChips options={[0, 7, 15, 30]} format={(n) => (n ? `Due in ${n} days` : 'Due on receipt')} value="" onPick={(n) => f.date && put('due_date')(addDays(f.date, n))} />
                ) : (
                  <QuickChips options={[7, 15, 30]} format={(n) => `Valid ${n} days`} value="" onPick={(n) => f.date && put('valid_until')(addDays(f.date, n))} />
                )}
              </div>
            </div>
          </section>

          {/* 3 — Items */}
          <section className="ad-card qe2-sec" id="qe-items">
            <SecHead
              n={3}
              title="Items"
              sub="Group items by room. Tap a suggestion to add it, then fill in quantity and rate."
              errors={secErrors.items}
              right={<b className="qe2-money">{inr(totals.subtotal)}</b>}
            />
            {lineErr.general && (
              <p className="qe2-alert" role="alert">
                <AlertCircle size={15} /> {lineErr.general}
              </p>
            )}
            <div className="qe2-table">
              {rooms.map((room) => {
                const rows = items.filter((it) => it.room === room)
                const roomTotal = rows.reduce((s, it) => s + totals.lineAmounts[items.indexOf(it)], 0)
                const lib = libFor(room)
                // Open on new quotations (that's when suggestions help most); a click toggles it per room.
                const libOpen = openLib[room] ?? isNew
                return (
                  <div className="qe2-room" key={room || '_'}>
                    <div className="qe2-roomhead">
                      <RoomName value={room} others={rooms.filter((r) => r !== room)} onCommit={(to) => renameRoom(room, to)} />
                      <span className="muted small">
                        {rows.filter((r) => r.description.trim()).length} item{rows.filter((r) => r.description.trim()).length === 1 ? '' : 's'}
                      </span>
                      <b className="qe2-money">{inr(roomTotal)}</b>
                      <Btn type="button" kind="ghost" size="sm" icon={Trash2} onClick={() => removeRoom(room)} title={`Remove ${room || 'this group'}`} aria-label={`Remove ${room || 'this group'}`} />
                    </div>
                    {lib.length > 0 && (
                      <div className="qe2-lib">
                        <button type="button" className="qe2-libtoggle" aria-expanded={libOpen} onClick={() => setOpenLib((o) => ({ ...o, [room]: !libOpen }))}>
                          <Sparkles size={13} /> Suggestions for {room || 'this group'} ({lib.length}) <ChevronDown size={13} className={cx('chev', libOpen && 'up')} />
                        </button>
                        {libOpen && (
                          <div className="qchips lib">
                            {lib.map((x) => (
                              <button type="button" key={x.description} onClick={() => addFromLibrary(room, x)}>
                                + {x.description} <small>({x.unit})</small>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {rows.map((it, idx) => {
                      const amt = totals.lineAmounts[items.indexOf(it)]
                      const er = lineErr.items[it.key] || {}
                      const bad = (k) => (er[k] ? 'true' : undefined)
                      return (
                        <div className={cx('qe2-row', amt < 0 && 'neg', Object.keys(er).length && 'has-err')} key={it.key}>
                          <div className="c-desc">
                            <input
                              className="d"
                              maxLength={300}
                              aria-invalid={bad('description')}
                              value={it.description}
                              onChange={(e) => setItem(it.key, { description: e.target.value })}
                              placeholder="Item, e.g. Base cabinets"
                              aria-label="Item"
                            />
                            <input
                              className="s"
                              maxLength={300}
                              aria-invalid={bad('specification')}
                              value={it.specification}
                              onChange={(e) => setItem(it.key, { specification: e.target.value })}
                              placeholder="Material, finish, hardware (optional)"
                              aria-label="Specification"
                            />
                          </div>
                          <label className="c-qty">
                            <span>Qty</span>
                            <input type="number" inputMode="decimal" min="0.01" step="0.01" aria-invalid={bad('quantity')} value={it.quantity} onChange={(e) => setItem(it.key, { quantity: e.target.value })} />
                          </label>
                          <label className="c-unit">
                            <span>Unit</span>
                            <select value={it.unit} onChange={(e) => setItem(it.key, { unit: e.target.value })}>
                              {options.units.map(([k, l]) => (
                                <option key={k} value={k}>
                                  {l}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="c-rate">
                            <span>Rate ₹</span>
                            <input type="number" inputMode="decimal" min="0" step="0.01" aria-invalid={bad('rate')} value={it.rate} onChange={(e) => setItem(it.key, { rate: e.target.value })} placeholder="0" />
                          </label>
                          <label className="c-disc">
                            <span>Discount ₹</span>
                            <input type="number" inputMode="decimal" min="0" step="0.01" aria-invalid={bad('discount')} value={it.discount} onChange={(e) => setItem(it.key, { discount: e.target.value })} />
                          </label>
                          <label className="c-gst">
                            <span>GST</span>
                            <select value={String(Number(it.tax_rate))} onChange={(e) => setItem(it.key, { tax_rate: e.target.value })}>
                              {GST_RATES.map((r) => (
                                <option key={r} value={r}>
                                  {r}%
                                </option>
                              ))}
                            </select>
                          </label>
                          <div className="c-amt">
                            <span>Amount</span>
                            <b>{inr(amt)}</b>
                          </div>
                          <div className="c-acts">
                            <button type="button" title="Move up" aria-label="Move up" disabled={idx === 0} onClick={() => moveItem(it.key, -1)}>
                              <ArrowUp size={14} />
                            </button>
                            <button type="button" title="Move down" aria-label="Move down" disabled={idx === rows.length - 1} onClick={() => moveItem(it.key, 1)}>
                              <ArrowDown size={14} />
                            </button>
                            <button type="button" title="Duplicate" aria-label="Duplicate" onClick={() => insertInRoom(room, { ...it, key: keySeq++, id: undefined })}>
                              <Copy size={14} />
                            </button>
                            <button type="button" title="Remove" aria-label="Remove item" onClick={() => setItems2((xs) => xs.filter((x) => x.key !== it.key))}>
                              <X size={14} />
                            </button>
                          </div>
                          {Object.keys(er).length > 0 && (
                            <span className="c-err" role="alert">
                              {Object.values(er).join(' ')}
                            </span>
                          )}
                        </div>
                      )
                    })}
                    <button type="button" className="qe2-additem" onClick={() => insertInRoom(room, blankItem(room))}>
                      <Plus size={14} /> Add item to {room || 'this group'}
                    </button>
                  </div>
                )
              })}
            </div>
            <div className="qe2-addroom">
              <b className="small">Add a room</b>
              <div className="qchips">
                {options.rooms
                  .filter((r) => !rooms.some((x) => x.toLowerCase() === r.toLowerCase()))
                  .map((r) => (
                    <button type="button" key={r} onClick={() => addRoom(r)}>
                      + {r}
                    </button>
                  ))}
              </div>
              <div className="qe2-addroom-in">
                <input
                  className="ad-input"
                  maxLength={80}
                  value={newRoom}
                  aria-invalid={newRoomErr ? 'true' : undefined}
                  onChange={(e) => {
                    setNewRoom(e.target.value)
                    setNewRoomErr('')
                  }}
                  placeholder="Or type a room name"
                  aria-label="New room name"
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addRoom(newRoom))}
                />
                <Btn type="button" onClick={() => addRoom(newRoom)} disabled={!newRoom.trim()}>
                  Add
                </Btn>
              </div>
              {newRoomErr && (
                <span className="ferr-inline" role="alert">
                  {newRoomErr}
                </span>
              )}
            </div>
          </section>

          {/* 4 — Payment (quotations only; invoices are paid through Receipts) */}
          {!inv && (
          <section className="ad-card qe2-sec" id="qe-payment">
            <SecHead n={4} title="Payment schedule" sub="Stages must add up to 100%. Amounts round to the rupee; the last stage takes the remainder." errors={secErrors.payment} />
            <QuickChips options={options.payment_presets} value="" format={(p) => p.label} onPick={(p) => put('payment_schedule')(p.stages.map((s) => ({ ...s })))} />
            <div className="qe2-sched">
              {schedule.map((s, i) => (
                <div className="qe2-stage" key={i}>
                  <span className="qe2-stage-n">{i + 1}</span>
                  <input
                    className="ad-input"
                    maxLength={60}
                    aria-label={`Stage ${i + 1} name`}
                    aria-invalid={lineErr.schedule && !String(s.label || '').trim() ? 'true' : undefined}
                    value={s.label}
                    onChange={(e) => setStage(i, { label: e.target.value })}
                    placeholder="Stage, e.g. Advance"
                  />
                  <div className="pct">
                    <input
                      className="ad-input"
                      type="number"
                      inputMode="decimal"
                      min="1"
                      max="100"
                      step="0.01"
                      aria-label={`Stage ${i + 1} percent`}
                      aria-invalid={lineErr.schedule && String(s.label || '').trim() ? 'true' : undefined}
                      value={s.percent}
                      onChange={(e) => setStage(i, { percent: e.target.value })}
                    />
                    <span>%</span>
                  </div>
                  <span className="qe2-money">{inr(stageAmts[i] || 0, 0)}</span>
                  <Btn type="button" kind="ghost" icon={X} onClick={() => put('payment_schedule')(schedule.filter((_, k) => k !== i))} title="Remove stage" aria-label={`Remove stage ${i + 1}`} />
                </div>
              ))}
              {!schedule.length && <p className="muted small">No payment stages — the PDF won’t show a schedule. Tap a preset above or add a stage.</p>}
            </div>
            <div className="qe2-schedfoot">
              <Btn type="button" size="sm" icon={Plus} onClick={() => put('payment_schedule')([...schedule, { label: '', percent: Math.max(0, Math.round((100 - schedulePct) * 100) / 100) || '' }])}>
                Add stage
              </Btn>
              {schedule.length > 0 && (
                <div className={cx('qe2-meter', schedulePct === 100 ? 'is-full' : 'is-off')} title={`${schedulePct}% allocated`}>
                  <i style={{ width: `${Math.min(schedulePct, 100)}%` }} />
                  <span>
                    {schedulePct}% {schedulePct === 100 ? '✓' : schedulePct < 100 ? `· ${Math.round((100 - schedulePct) * 100) / 100}% left` : `· ${Math.round((schedulePct - 100) * 100) / 100}% over`}
                  </span>
                </div>
              )}
            </div>
            {lineErr.schedule && (
              <p className="qe2-alert" role="alert">
                <AlertCircle size={15} /> {lineErr.schedule}
              </p>
            )}
          </section>
          )}

          {/* 5 — Terms */}
          <section className="ad-card qe2-sec" id="qe-terms">
            <button type="button" className="qe2-collapse" aria-expanded={termsOpen} onClick={() => setTermsOpen((o) => !o)}>
              <SecHead
                n={inv ? 4 : 5}
                title={inv ? 'Terms & note' : 'Timeline, warranty & terms'}
                sub={termsOpen ? 'Printed at the end of the PDF.' : `Defaults from Accounts → Settings — open to change them for this ${K.noun}.`}
                errors={secErrors.terms}
              />
              <ChevronDown size={18} className={cx('chev', termsOpen && 'up')} />
            </button>
            {termsOpen && (
              <div className="qe2-fields">
                {!inv && (
                  <>
                    <Field label="Installation timeline" error={v.errors.delivery}>
                      <textarea rows={2} maxLength={240} value={f.delivery} onChange={set('delivery')} />
                    </Field>
                    <Field label="Warranty" error={v.errors.warranty}>
                      <textarea rows={2} maxLength={240} value={f.warranty} onChange={set('warranty')} />
                    </Field>
                    <div className="span2">
                      <Field label="Not included (one per line)" error={v.errors.exclusions}>
                        <textarea rows={3} maxLength={3000} value={f.exclusions} onChange={set('exclusions')} />
                      </Field>
                    </div>
                  </>
                )}
                <div className="span2">
                  <Field label="Terms & conditions (one per line — numbered on the PDF)" error={v.errors.terms}>
                    <textarea rows={6} maxLength={6000} value={f.terms} onChange={set('terms')} />
                  </Field>
                </div>
                <div className="span2">
                  <Field label="Note to the customer (optional)" error={v.errors.notes}>
                    <textarea rows={2} maxLength={2000} value={f.notes} onChange={set('notes')} placeholder="e.g. Prices include delivery and installation within Coimbatore." />
                  </Field>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Summary */}
        <aside className="qe2-side">
          <div className="ad-card qe2-sum">
            <span className="qe2-sumlbl">Grand total</span>
            <b className="qe2-grand">{inr(totals.total)}</b>
            <p className="muted small">{rupeesInWords(totals.total)}</p>
            <dl>
              <dt>Subtotal</dt>
              <dd>{inr(totals.subtotal)}</dd>
              {totals.itemDiscount > 0 && (
                <>
                  <dt>Item discounts</dt>
                  <dd>– {inr(totals.itemDiscount)}</dd>
                </>
              )}
            </dl>
            <Field label={`Extra discount on the whole ${K.noun} (₹)`} error={v.errors.extra_discount}>
              <input type="number" inputMode="decimal" min="0" step="0.01" value={f.extra_discount} onChange={set('extra_discount')} />
            </Field>
            <dl>
              <dt>Taxable value</dt>
              <dd>{inr(totals.taxable)}</dd>
              {f.tax_mode === 'INTRA' && (
                <>
                  <dt>CGST</dt>
                  <dd>{inr(totals.cgst)}</dd>
                  <dt>SGST</dt>
                  <dd>{inr(totals.sgst)}</dd>
                </>
              )}
              {f.tax_mode === 'INTER' && (
                <>
                  <dt>IGST</dt>
                  <dd>{inr(totals.igst)}</dd>
                </>
              )}
              {totals.roundOff !== 0 && (
                <>
                  <dt>Round off</dt>
                  <dd>{inr(totals.roundOff)}</dd>
                </>
              )}
            </dl>
            {!inv && schedule.length > 0 && (
              <div className="qe2-sumstages">
                <span className="qe2-sumlbl">Payment</span>
                {schedule.map((s, i) => (
                  <div key={i}>
                    <span>
                      {s.label || `Stage ${i + 1}`} <small className="muted">{Number(s.percent || 0)}%</small>
                    </span>
                    <b>{inr(stageAmts[i] || 0, 0)}</b>
                  </div>
                ))}
              </div>
            )}
            {totals.lineOver && <p className="qe2-alert small">An item’s discount is larger than its amount.</p>}
            {totalErrors > 0 && (
              <div className="qe2-fix" role="alert">
                <b>
                  <AlertCircle size={15} /> {totalErrors} thing{totalErrors > 1 ? 's' : ''} to fix
                </b>
                {SECTIONS.filter(([id]) => secErrors[id]).map(([id, label]) => (
                  <button type="button" key={id} onClick={() => (id === 'terms' && setTermsOpen(true), jump(id))}>
                    {label} · {secErrors[id]}
                  </button>
                ))}
              </div>
            )}
            <div className="qe-actions">{actions}</div>
            <p className="muted small" style={{ marginTop: 10 }}>
              {filledCount} item{filledCount === 1 ? '' : 's'} in {rooms.length} room{rooms.length === 1 ? '' : 's'}. Empty rows are skipped.
            </p>
          </div>
        </aside>
      </div>

      {/* Phones: total and Save always in reach. */}
      <div className="qe2-mbar">
        <div>
          <small className="muted">Grand total</small>
          <b>{inr(totals.total)}</b>
        </div>
        <Btn kind="pri" icon={Save} disabled={save.isPending} onClick={() => trySave(null)}>
          {save.isPending ? 'Saving…' : 'Save'}
        </Btn>
      </div>
    </div>
  )
}
