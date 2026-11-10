import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowLeft, ArrowUp, Copy, Download, Eye, Plus, Save, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { api, apiErrorMessage } from '@/shared/api/client'
import { cx } from '@/shared/format'

import { QuickChips } from '../components/leadKit'
import { Badge, Btn, Empty, Field, Loading, useToast } from '../components/ui'
import { BUSINESS_LINES } from '../labels'
import { downloadPdf, openPdf, QUOTE_STATUS_TONE } from './api'
import { computeTotals, inr, rupeesInWords } from './calc'

const GST_RATES = [0, 5, 12, 18, 28]
let keySeq = 1
const blankItem = (room = '', extra = {}) => ({ key: keySeq++, room, description: '', specification: '', hsn_sac: '', quantity: '1', unit: 'nos', rate: '', discount: '0', tax_rate: '18', ...extra })
const addDays = (iso, n) => {
  const d = new Date(iso)
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

export default function QuotationEditor() {
  const { id: leadId, qid } = useParams()
  const nav = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const isNew = !qid

  const { data: options } = useQuery({ queryKey: ['admin', 'quote-options'], queryFn: () => api.get('/quotation-options/').then((r) => r.data), staleTime: Infinity })
  const { data: source, isLoading, isError } = useQuery({
    queryKey: ['admin', 'quotation', qid || `new-${leadId}`],
    queryFn: () => (isNew ? api.get('/quotations/defaults/', { params: { lead: leadId } }) : api.get(`/quotations/${qid}/`)).then((r) => r.data),
    refetchOnMount: 'always',
  })

  const [f, setF] = useState(null)
  const [items, setItems] = useState([])
  const [newRoom, setNewRoom] = useState('')
  useEffect(() => {
    if (!source) return
    setF({ ...source })
    setItems(source.items?.length ? source.items.map((it) => ({ ...it, key: keySeq++ })) : (source.rooms || ['Kitchen']).map((r) => blankItem(r)))
  }, [source])

  const totals = useMemo(() => computeTotals(items, { taxMode: f?.tax_mode, extraDiscount: f?.extra_discount }), [items, f?.tax_mode, f?.extra_discount])
  const rooms = useMemo(() => [...new Set(items.map((i) => i.room))], [items])
  const schedulePct = (f?.payment_schedule || []).reduce((s, r) => s + Number(r.percent || 0), 0)

  const save = useMutation({
    mutationFn: async ({ then }) => {
      const body = {
        ...Object.fromEntries(
          [
            'customer_name', 'customer_phone', 'customer_email', 'customer_gstin', 'site_address', 'title', 'business_line', 'property_type',
            'date', 'valid_until', 'tax_mode', 'extra_discount', 'payment_schedule', 'delivery', 'warranty', 'exclusions', 'terms', 'notes',
          ].map((k) => [k, f[k] ?? '']),
        ),
        valid_until: f.valid_until || null,
        extra_discount: f.extra_discount || 0,
        lead: isNew ? Number(leadId) : f.lead,
        items: items
          .filter((it) => it.description.trim())
          .map(({ key, id, amount, ...it }) => ({ ...it, quantity: it.quantity || 1, rate: it.rate || 0, discount: it.discount || 0 })),
      }
      const res = isNew ? await api.post('/quotations/', body) : await api.patch(`/quotations/${qid}/`, body)
      return { quote: res.data, then }
    },
    onSuccess: async ({ quote, then }) => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      toast(`Quotation ${quote.number} saved`)
      if (isNew) nav(`/admin/quotations/${quote.id}`, { replace: true })
      if (then === 'view') await openPdf(quote)
      if (then === 'download') await downloadPdf(quote)
    },
    onError: (e) => toast(apiErrorMessage(e), 'bad'),
  })

  if (isLoading || !f || !options) return isError ? <Empty>Quotation not found.</Empty> : <Loading />

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const put = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  const setItem = (key, patch) => setItems((xs) => xs.map((it) => (it.key === key ? { ...it, ...patch } : it)))
  const moveItem = (key, d) =>
    setItems((xs) => {
      const i = xs.findIndex((x) => x.key === key)
      const j = i + d
      if (j < 0 || j >= xs.length || xs[j].room !== xs[i].room) return xs
      const next = [...xs]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
  const insertInRoom = (room, item) =>
    setItems((xs) => {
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
  }
  const renameRoom = (from, to) => setItems((xs) => xs.map((it) => (it.room === from ? { ...it, room: to } : it)))
  const removeRoom = (room) => window.confirm(`Remove ${room || 'this group'} and its items?`) && setItems((xs) => xs.filter((it) => it.room !== room))
  const addRoom = (room) => {
    if (!room.trim() || rooms.includes(room.trim())) return
    setItems((xs) => [...xs, blankItem(room.trim())])
    setNewRoom('')
  }
  const libFor = (room) => options.items[room] || []
  const schedule = f.payment_schedule || []
  const setStage = (i, patch) => put('payment_schedule')(schedule.map((s, k) => (k === i ? { ...s, ...patch } : s)))
  const locked = f.status && f.status !== 'DRAFT'

  return (
    <div className="qe">
      <Link to={f.lead ? `/admin/enquiries/${f.lead}?tab=quotations` : '/admin/quotations'} className="muted small" style={{ display: 'inline-flex', gap: 6, alignItems: 'center', marginBottom: 12 }}>
        <ArrowLeft size={14} /> {f.lead ? 'Back to the enquiry' : 'All quotations'}
      </Link>
      <div className="ad-pagehead">
        <div>
          <h1>{isNew ? 'New quotation' : `Quotation ${f.number}`}</h1>
          <p className="muted">
            {isNew ? 'Details are filled in from the enquiry — check them, add the items, then save.' : <Badge tone={QUOTE_STATUS_TONE[f.status]}>{f.status_label}</Badge>}
            {f.revision_number && <span className="small"> · revision of {f.revision_number}</span>}
          </p>
        </div>
      </div>
      {locked && (
        <div className="qe-warn">
          This quotation has been {f.status_label.toLowerCase()}. You can still correct it, but for a new offer use <b>Make a revision</b> on the enquiry’s Quotations tab.
        </div>
      )}

      <div className="qe-grid">
        <div className="qe-main">
          <section className="ad-card ad-form">
            <h2>Customer & site</h2>
            <div className="row">
              <Field label="Customer name *">
                <input required value={f.customer_name} onChange={set('customer_name')} />
              </Field>
              <Field label="Phone">
                <input value={f.customer_phone} onChange={set('customer_phone')} />
              </Field>
            </div>
            <div className="row">
              <Field label="Email">
                <input type="email" value={f.customer_email} onChange={set('customer_email')} />
              </Field>
              <Field label="Customer GSTIN (business customers)">
                <input value={f.customer_gstin} onChange={set('customer_gstin')} maxLength={15} />
              </Field>
            </div>
            <Field label="Site address">
              <textarea rows={2} value={f.site_address} onChange={set('site_address')} />
            </Field>
          </section>

          <section className="ad-card ad-form">
            <h2>Project</h2>
            <Field label="Project title *" hint='Shown at the top of the quotation, e.g. "UPVC kitchen & 2 wardrobes — 3BHK"'>
              <input required value={f.title} onChange={set('title')} />
            </Field>
            <Field label="Material">
              <div className="qchips">
                {BUSINESS_LINES.map(([k, l]) => (
                  <button type="button" key={k} className={f.business_line === k ? 'on' : ''} onClick={() => put('business_line')(f.business_line === k ? '' : k)}>
                    {l}
                  </button>
                ))}
              </div>
            </Field>
            <div className="row">
              <Field label="Property">
                <input value={f.property_type} onChange={set('property_type')} placeholder="e.g. 3BHK apartment" />
              </Field>
              <Field label="GST">
                <select value={f.tax_mode} onChange={set('tax_mode')}>
                  {options.tax_modes.map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="row">
              <Field label="Quotation date">
                <input type="date" value={f.date} onChange={set('date')} />
              </Field>
              <Field label="Valid till">
                <input type="date" value={f.valid_until || ''} onChange={set('valid_until')} />
              </Field>
            </div>
            <QuickChips options={[7, 15, 30]} format={(n) => `Valid ${n} days`} value="" onPick={(n) => put('valid_until')(addDays(f.date, n))} />
          </section>

          <section className="ad-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <h2>Items</h2>
              <span className="muted small">Group items by room. Tap a suggestion to add it, then fill in quantity and rate.</span>
            </div>
            {rooms.map((room) => {
              const rows = items.filter((it) => it.room === room)
              const roomTotal = rows.reduce((s, it) => s + totals.lineAmounts[items.indexOf(it)], 0)
              return (
                <div className="qe-room" key={room || '_'}>
                  <div className="qe-room-head">
                    <input className="qe-room-name" value={room} placeholder="Room / area" onChange={(e) => renameRoom(room, e.target.value)} />
                    <span className="muted small">{inr(roomTotal)}</span>
                    <Btn type="button" kind="ghost" size="sm" icon={Trash2} onClick={() => removeRoom(room)} title="Remove room" />
                  </div>
                  <div className="qchips lib">
                    {libFor(room).map((lib) => (
                      <button type="button" key={lib.description} onClick={() => addFromLibrary(room, lib)}>
                        + {lib.description} <small>({lib.unit})</small>
                      </button>
                    ))}
                  </div>
                  <div className="qe-items">
                    {rows.map((it) => {
                      const amt = totals.lineAmounts[items.indexOf(it)]
                      return (
                        <div className={cx('qe-row', amt < 0 && 'bad')} key={it.key}>
                          <div className="desc">
                            <input value={it.description} onChange={(e) => setItem(it.key, { description: e.target.value })} placeholder="Item, e.g. Base cabinets" aria-label="Item" />
                            <input className="spec" value={it.specification} onChange={(e) => setItem(it.key, { specification: e.target.value })} placeholder="Material, finish, hardware (optional)" aria-label="Specification" />
                          </div>
                          <div className="amt">
                            <small>Amount</small>
                            <b>{inr(amt)}</b>
                          </div>
                          <div className="nums">
                            <label>
                              <span>Qty</span>
                              <input type="number" min="0" step="0.01" value={it.quantity} onChange={(e) => setItem(it.key, { quantity: e.target.value })} />
                            </label>
                            <label>
                              <span>Unit</span>
                              <select value={it.unit} onChange={(e) => setItem(it.key, { unit: e.target.value })}>
                                {options.units.map(([k, l]) => (
                                  <option key={k} value={k}>
                                    {l}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>
                              <span>Rate (₹)</span>
                              <input type="number" min="0" step="0.01" value={it.rate} onChange={(e) => setItem(it.key, { rate: e.target.value })} placeholder="0" />
                            </label>
                            <label>
                              <span>Discount (₹)</span>
                              <input type="number" min="0" step="0.01" value={it.discount} onChange={(e) => setItem(it.key, { discount: e.target.value })} />
                            </label>
                            <label>
                              <span>GST</span>
                              <select value={String(Number(it.tax_rate))} onChange={(e) => setItem(it.key, { tax_rate: e.target.value })}>
                                {GST_RATES.map((r) => (
                                  <option key={r} value={r}>
                                    {r}%
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>
                          <div className="acts">
                            <button type="button" title="Move up" onClick={() => moveItem(it.key, -1)}>
                              <ArrowUp size={14} />
                            </button>
                            <button type="button" title="Move down" onClick={() => moveItem(it.key, 1)}>
                              <ArrowDown size={14} />
                            </button>
                            <button type="button" title="Duplicate" onClick={() => insertInRoom(room, { ...it, key: keySeq++, id: undefined })}>
                              <Copy size={14} />
                            </button>
                            <button type="button" title="Remove" onClick={() => setItems((xs) => xs.filter((x) => x.key !== it.key))}>
                              <X size={14} />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  <Btn type="button" size="sm" icon={Plus} onClick={() => insertInRoom(room, blankItem(room))}>
                    Add item to {room || 'this group'}
                  </Btn>
                </div>
              )
            })}
            <div className="qe-addroom">
              <b className="small">Add a room</b>
              <div className="qchips">
                {options.rooms
                  .filter((r) => !rooms.includes(r))
                  .map((r) => (
                    <button type="button" key={r} onClick={() => addRoom(r)}>
                      + {r}
                    </button>
                  ))}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <input className="ad-input" value={newRoom} onChange={(e) => setNewRoom(e.target.value)} placeholder="Or type a room name" onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addRoom(newRoom))} />
                <Btn type="button" onClick={() => addRoom(newRoom)} disabled={!newRoom.trim()}>
                  Add
                </Btn>
              </div>
            </div>
          </section>

          <section className="ad-card ad-form">
            <h2>Payment schedule</h2>
            <QuickChips
              options={options.payment_presets}
              value=""
              format={(p) => p.label}
              onPick={(p) => put('payment_schedule')(p.stages.map((s) => ({ ...s })))}
            />
            <div className="qe-sched">
              {schedule.map((s, i) => (
                <div className="qe-sched-row" key={i}>
                  <input className="ad-input" value={s.label} onChange={(e) => setStage(i, { label: e.target.value })} placeholder="Stage, e.g. Advance" />
                  <div className="pct">
                    <input className="ad-input" type="number" min="0" max="100" value={s.percent} onChange={(e) => setStage(i, { percent: e.target.value })} />
                    <span>%</span>
                  </div>
                  <span className="muted small">{inr((totals.total * Number(s.percent || 0)) / 100, 0)}</span>
                  <Btn type="button" kind="ghost" icon={X} onClick={() => put('payment_schedule')(schedule.filter((_, k) => k !== i))} title="Remove stage" />
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Btn type="button" size="sm" icon={Plus} onClick={() => put('payment_schedule')([...schedule, { label: '', percent: 0 }])}>
                Add stage
              </Btn>
              <span className={cx('small', schedulePct !== 100 && schedule.length ? 'err-t' : 'muted')}>
                Total {schedulePct}% {schedule.length > 0 && schedulePct !== 100 && '— must be 100%'}
              </span>
            </div>
          </section>

          <section className="ad-card ad-form">
            <h2>Timeline, warranty & terms</h2>
            <div className="row">
              <Field label="Installation timeline">
                <textarea rows={2} value={f.delivery} onChange={set('delivery')} />
              </Field>
              <Field label="Warranty">
                <textarea rows={2} value={f.warranty} onChange={set('warranty')} />
              </Field>
            </div>
            <Field label="Not included (one per line)">
              <textarea rows={3} value={f.exclusions} onChange={set('exclusions')} />
            </Field>
            <Field label="Terms & conditions (one per line — numbered on the PDF)">
              <textarea rows={6} value={f.terms} onChange={set('terms')} />
            </Field>
            <Field label="Note to the customer (optional)">
              <textarea rows={2} value={f.notes} onChange={set('notes')} placeholder="e.g. Prices include delivery and installation within Coimbatore." />
            </Field>
          </section>
        </div>

        <aside className="qe-side">
          <div className="ad-card qe-totals">
            <h2>Total</h2>
            <dl>
              <dt>Subtotal</dt>
              <dd>{inr(totals.subtotal)}</dd>
              <dt>Item discounts</dt>
              <dd>– {inr(totals.discount - Number(f.extra_discount || 0))}</dd>
            </dl>
            <Field label="Extra discount on the whole quotation (₹)">
              <input type="number" min="0" value={f.extra_discount} onChange={set('extra_discount')} />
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
            <div className="grand">
              <span>Grand total</span>
              <b>{inr(totals.total)}</b>
            </div>
            <p className="muted small" style={{ marginTop: 6 }}>
              {rupeesInWords(totals.total)}
            </p>
            {totals.overDiscount && <p className="err-t small">A discount is larger than the amount it applies to.</p>}
            <div className="qe-actions">
              <Btn kind="pri" icon={Save} disabled={save.isPending} onClick={() => save.mutate({ then: null })}>
                {save.isPending ? 'Saving…' : 'Save'}
              </Btn>
              <Btn icon={Eye} disabled={save.isPending} onClick={() => save.mutate({ then: 'view' })}>
                Save & view PDF
              </Btn>
              <Btn icon={Download} disabled={save.isPending} onClick={() => save.mutate({ then: 'download' })}>
                Save & download PDF
              </Btn>
            </div>
            <p className="muted small" style={{ marginTop: 10 }}>
              {items.filter((i) => i.description.trim()).length} items in {rooms.length} room{rooms.length === 1 ? '' : 's'}. Empty rows are skipped.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
