import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Columns3, List, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { api, apiErrorMessage } from '@/shared/api/client'
import { cx, formatDateTime, formatPhone, rupees, timeAgo } from '@/shared/format'

import { BUDGET_CHOICES, QuickChips, TIMELINE_CHOICES } from '../components/leadKit'
import { Badge, Btn, Drawer, Empty, Field, Loading, PageHead, SearchBox, useToast } from '../components/ui'
import { BUSINESS_LINES, LEAD_SOURCES, LEAD_STATUSES, PROPERTY_TYPES } from '../labels'
import LeadBoard from './LeadBoard'

function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

/** Tap-to-choose buttons for a small set of options (replaces a dropdown). */
function ChoiceRow({ options, value, onChange, allowBlank = true }) {
  return (
    <div className="qchips">
      {options.map(([k, l]) => (
        <button type="button" key={k} className={value === k ? 'on' : ''} onClick={() => onChange(allowBlank && value === k ? '' : k)}>
          {l}
        </button>
      ))}
    </div>
  )
}

export function LeadForm({ initial, onSaved, onClose }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [f, setF] = useState(
    initial || { name: '', phone: '', email: '', location: '', service: null, service_label: '', business_line: '', property_type: '', budget: '', timeline: '', message: '', source: 'PHONE', quoted_amount: null },
  )
  const { data: services = [] } = useQuery({ queryKey: ['admin', 'services-mini'], queryFn: () => api.get('/website/services/').then((r) => r.data) })
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const put = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  const save = useMutation({
    mutationFn: (body) => (initial ? api.patch(`/crm/leads/${initial.id}/`, body) : api.post('/crm/leads/', body)).then((r) => r.data),
    onSuccess: (lead) => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      toast(initial ? 'Enquiry updated' : 'Enquiry added')
      onSaved?.(lead)
    },
    onError: (e) => toast(apiErrorMessage(e), 'bad'),
  })
  const pickService = (id) => {
    const svc = services.find((s) => s.id === Number(id))
    setF((x) => ({ ...x, service: id ? Number(id) : null, service_label: svc?.title || x.service_label, business_line: svc?.business_line || x.business_line }))
  }
  const submit = (e) => {
    e.preventDefault()
    save.mutate({ ...f, quoted_amount: f.quoted_amount === '' ? null : f.quoted_amount })
  }
  return (
    <Drawer
      title={initial ? 'Edit enquiry' : 'Add enquiry'}
      onClose={onClose}
      footer={
        <>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn kind="pri" type="submit" form="lead-form" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : 'Save'}
          </Btn>
        </>
      }
    >
      <form id="lead-form" className="ad-form" onSubmit={submit}>
        <div className="row">
          <Field label="Name *">
            <input required value={f.name} onChange={set('name')} autoFocus={!initial} />
          </Field>
          <Field label="Mobile number *">
            <input required value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="10-digit number" />
          </Field>
        </div>
        <Field label="How did they reach us?">
          <ChoiceRow options={LEAD_SOURCES.filter(([k]) => !['WEBSITE', 'ASSISTANT'].includes(k) || f.source === k)} value={f.source} onChange={put('source')} allowBlank={false} />
        </Field>
        <Field label="Service">
          <select value={f.service || ''} onChange={(e) => pickService(e.target.value)}>
            <option value="">— Choose a service —</option>
            {['UPVC', 'POLYWOOD'].map((line) => (
              <optgroup key={line} label={line === 'UPVC' ? 'UPVC Works' : 'Polywood Works'}>
                {services
                  .filter((s) => s.business_line === line)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </Field>
        <Field label="Material">
          <ChoiceRow options={BUSINESS_LINES} value={f.business_line} onChange={put('business_line')} />
        </Field>
        <Field label="Property type">
          <ChoiceRow options={PROPERTY_TYPES} value={f.property_type} onChange={put('property_type')} />
        </Field>
        <Field label="Budget">
          <input value={f.budget} onChange={set('budget')} placeholder="Tap below or type" />
        </Field>
        <QuickChips options={BUDGET_CHOICES} value={f.budget} onPick={put('budget')} />
        <Field label="Timeline">
          <input value={f.timeline} onChange={set('timeline')} placeholder="Tap below or type" />
        </Field>
        <QuickChips options={TIMELINE_CHOICES} value={f.timeline} onPick={put('timeline')} />
        <div className="row">
          <Field label="Location">
            <input value={f.location} onChange={set('location')} placeholder="e.g. Podanur, Coimbatore" />
          </Field>
          <Field label="Email">
            <input type="email" value={f.email} onChange={set('email')} />
          </Field>
        </div>
        <Field label="Requirements / notes">
          <textarea value={f.message} onChange={set('message')} />
        </Field>
      </form>
    </Drawer>
  )
}

export default function LeadsPage() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('search') || '')
  const [adding, setAdding] = useState(false)
  const search = useDebounced(q)
  const view = params.get('view') === 'board' ? 'board' : 'list'
  const status = params.get('status') || ''
  const open = params.get('open') || ''
  const source = params.get('source') || ''
  const line = params.get('business_line') || ''
  const page = Number(params.get('page') || 1)

  const update = (patch) => {
    const merged = { view: view === 'board' ? 'board' : '', status, open, source, business_line: line, page: 1, ...patch }
    setParams(Object.fromEntries(Object.entries(merged).filter(([k, v]) => v && !(k === 'page' && v === 1))), { replace: true })
  }

  const common = { search: search || undefined, source: source || undefined, business_line: line || undefined }
  const listKey = ['admin', 'leads', { ...common, status, open, page }]
  const boardKey = ['admin', 'leads', 'board', common]

  const { data, isLoading } = useQuery({
    queryKey: listKey,
    queryFn: () => api.get('/crm/leads/', { params: { ...common, status: status || undefined, open: open || undefined, page } }).then((r) => r.data),
    placeholderData: (prev) => prev,
    enabled: view === 'list',
  })
  const { data: board, isLoading: boardLoading } = useQuery({
    queryKey: boardKey,
    queryFn: () => api.get('/crm/leads/', { params: { ...common, page_size: 500 } }).then((r) => r.data),
    enabled: view === 'board',
  })
  const { data: counts } = useQuery({
    queryKey: ['admin', 'leads', 'counts', common],
    queryFn: () => api.get('/crm/leads/counts/', { params: common }).then((r) => r.data),
    placeholderData: (prev) => prev,
  })

  const filtersOn = search || status || source || line || open
  const n = (k) => (counts ? <span className="n">{counts[k] ?? 0}</span> : null)

  return (
    <>
      <PageHead title="Enquiries" sub="Every website form, assistant and manually added enquiry.">
        <div className="seg">
          <button className={cx(view === 'list' && 'on')} onClick={() => update({ view: '' })}>
            <List size={15} /> List
          </button>
          <button className={cx(view === 'board' && 'on')} onClick={() => update({ view: 'board', status: '', open: '' })}>
            <Columns3 size={15} /> Board
          </button>
        </div>
        <Btn kind="pri" icon={Plus} onClick={() => setAdding(true)}>
          Add enquiry
        </Btn>
      </PageHead>
      <div className="ad-toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="Name, phone, location, message…" />
        <select className="ad-input" style={{ width: 'auto' }} value={source} onChange={(e) => update({ source: e.target.value })}>
          <option value="">All sources</option>
          {LEAD_SOURCES.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        <select className="ad-input" style={{ width: 'auto' }} value={line} onChange={(e) => update({ business_line: e.target.value })}>
          <option value="">All materials</option>
          {BUSINESS_LINES.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </div>

      {view === 'board' ? (
        boardLoading || !board ? <Loading /> : <LeadBoard leads={board.results} queryKey={boardKey} />
      ) : (
        <>
          <div className="chips-f status-tabs" style={{ marginBottom: 14 }}>
            <button className={!status && !open ? 'on' : ''} onClick={() => update({ status: '', open: '' })}>
              All {n('all')}
            </button>
            <button className={open === 'true' ? 'on' : ''} onClick={() => update({ status: '', open: 'true' })}>
              Open {n('open')}
            </button>
            {LEAD_STATUSES.map(([k, l]) => (
              <button key={k} className={status === k ? 'on' : ''} onClick={() => update({ status: k, open: '' })}>
                {l} {n(k)}
              </button>
            ))}
          </div>

          {isLoading ? (
            <Loading />
          ) : !data?.results.length ? (
            <Empty>{filtersOn ? 'No enquiries match these filters.' : 'No enquiries yet.'}</Empty>
          ) : (
            <>
              <div className="ad-table-wrap">
                <table className="ad-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Looking for</th>
                      <th>Status</th>
                      <th>{status === 'QUOTATION_SENT' || status === 'NEGOTIATION' || status === 'WON' ? 'Quoted' : 'Source'}</th>
                      <th>Assigned</th>
                      <th>Next follow-up</th>
                      <th>Received</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.results.map((l) => (
                      <tr key={l.id} className="click" onClick={() => nav(`/admin/enquiries/${l.id}`)}>
                        <td>
                          <b>{l.name}</b>
                          <div className="muted small">
                            {formatPhone(l.phone)}
                            {l.location && ` · ${l.location}`}
                          </div>
                        </td>
                        <td>
                          {l.service_label || <span className="muted">—</span>}
                          {l.business_line && (
                            <div style={{ marginTop: 4 }}>
                              <Badge tone={l.business_line} plain>
                                {l.business_line_label}
                              </Badge>
                            </div>
                          )}
                        </td>
                        <td>
                          <Badge tone={l.status}>{l.status_label}</Badge>
                        </td>
                        <td className="small">
                          {status === 'QUOTATION_SENT' || status === 'NEGOTIATION' || status === 'WON' ? <b>{rupees(l.quoted_amount) || '—'}</b> : l.source_label}
                        </td>
                        <td className="small">{l.assigned_to_name || <span className="muted">—</span>}</td>
                        <td className="small">{l.next_follow_up ? formatDateTime(l.next_follow_up) : <span className="muted">—</span>}</td>
                        <td className="small muted" title={formatDateTime(l.created_at)}>
                          {timeAgo(l.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="ad-pager">
                <span>
                  {data.count} enquir{data.count === 1 ? 'y' : 'ies'}
                </span>
                <div className="abtns">
                  <Btn size="sm" disabled={!data.previous} onClick={() => update({ page: page - 1 })}>
                    ← Prev
                  </Btn>
                  <span>Page {page}</span>
                  <Btn size="sm" disabled={!data.next} onClick={() => update({ page: page + 1 })}>
                    Next →
                  </Btn>
                </div>
              </div>
            </>
          )}
        </>
      )}
      {adding && <LeadForm onClose={() => setAdding(false)} onSaved={(lead) => nav(`/admin/enquiries/${lead.id}`)} />}
    </>
  )
}
