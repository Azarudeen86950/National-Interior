import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Columns3, List, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { api, apiErrorMessage } from '@/shared/api/client'
import { cx, formatDateTime, formatPhone, rupees, timeAgo } from '@/shared/format'
import { email, maxLen, mobile, name, required, useValidation } from '@/shared/validate'

import { Pager } from '../components/kit'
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

const LEAD_RULES = {
  name: [required('Enter the customer’s name.'), name, maxLen(120)],
  phone: [required('Enter a mobile number.'), mobile],
  email: [email, maxLen(254)],
  location: [maxLen(160)],
  budget: [maxLen(60)],
  timeline: [maxLen(60)],
  message: [maxLen(3000)],
}

export function LeadForm({ initial, onSaved, onClose }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [f, setF] = useState(
    initial || { name: '', phone: '', email: '', location: '', service: null, service_label: '', business_line: '', property_type: '', budget: '', timeline: '', message: '', source: 'PHONE', quoted_amount: null },
  )
  const { data: services = [] } = useQuery({ queryKey: ['admin', 'services-mini'], queryFn: () => api.get('/website/services/').then((r) => r.data) })
  const v = useValidation(LEAD_RULES)
  const put = (k) => (val) => {
    setF((x) => ({ ...x, [k]: val }))
    v.clear(k)
  }
  const set = (k) => (e) => put(k)(e.target.value)
  const save = useMutation({
    mutationFn: (body) => (initial ? api.patch(`/crm/leads/${initial.id}/`, body) : api.post('/crm/leads/', body)).then((r) => r.data),
    onSuccess: (lead) => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      toast(initial ? 'Enquiry updated' : 'Enquiry added')
      onSaved?.(lead)
    },
    onError: (e) => v.fromServer(e) || toast(apiErrorMessage(e), 'bad'),
  })
  const pickService = (id) => {
    const svc = services.find((s) => s.id === Number(id))
    setF((x) => ({ ...x, service: id ? Number(id) : null, service_label: svc?.title || x.service_label, business_line: svc?.business_line || x.business_line }))
  }
  const submit = (e) => {
    e.preventDefault()
    if (!v.check(f)) return
    save.mutate({ ...f, name: f.name.trim(), quoted_amount: f.quoted_amount === '' ? null : f.quoted_amount })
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
      <form id="lead-form" className="ad-form" onSubmit={submit} noValidate>
        <div className="row">
          <Field label="Name *" error={v.errors.name}>
            <input required maxLength={120} value={f.name} onChange={set('name')} autoFocus={!initial} />
          </Field>
          <Field label="Mobile number *" error={v.errors.phone}>
            <input required maxLength={16} value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="10-digit number" />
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
        <Field label="Budget" error={v.errors.budget}>
          <input maxLength={60} value={f.budget} onChange={set('budget')} placeholder="Tap below or type" />
        </Field>
        <QuickChips options={BUDGET_CHOICES} value={f.budget} onPick={put('budget')} />
        <Field label="Timeline" error={v.errors.timeline}>
          <input maxLength={60} value={f.timeline} onChange={set('timeline')} placeholder="Tap below or type" />
        </Field>
        <QuickChips options={TIMELINE_CHOICES} value={f.timeline} onPick={put('timeline')} />
        <div className="row">
          <Field label="Location" error={v.errors.location}>
            <input maxLength={160} value={f.location} onChange={set('location')} placeholder="e.g. Podanur, Coimbatore" />
          </Field>
          <Field label="Email" error={v.errors.email}>
            <input type="email" maxLength={254} value={f.email} onChange={set('email')} />
          </Field>
        </div>
        <Field label="Requirements / notes" error={v.errors.message}>
          <textarea maxLength={3000} value={f.message} onChange={set('message')} />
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
      <PageHead title="Leads" sub="Every enquiry — from the website form, the assistant, or added by you.">
        <div className="seg">
          <button className={cx(view === 'list' && 'on')} onClick={() => update({ view: '' })}>
            <List size={15} /> List
          </button>
          <button className={cx(view === 'board' && 'on')} onClick={() => update({ view: 'board', status: '', open: '' })}>
            <Columns3 size={15} /> Board
          </button>
        </div>
        <Btn kind="pri" icon={Plus} onClick={() => setAdding(true)}>
          Add lead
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
            <Empty>{filtersOn ? 'No leads match these filters.' : 'No leads yet.'}</Empty>
          ) : (
            <>
              <div className="ad-table-wrap">
                <table className="ad-table rtable">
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
                      <tr key={l.id} className="click" onClick={() => nav(`/admin/leads/${l.id}`)}>
                        <td>
                          <b>{l.name}</b>
                          <div className="muted small">
                            {formatPhone(l.phone)}
                            {l.location && ` · ${l.location}`}
                          </div>
                        </td>
                        <td data-l="Looking for">
                          {l.service_label || <span className="muted">—</span>}
                          {l.business_line && (
                            <div style={{ marginTop: 4 }}>
                              <Badge tone={l.business_line} plain>
                                {l.business_line_label}
                              </Badge>
                            </div>
                          )}
                        </td>
                        <td data-l="Status">
                          <Badge tone={l.status}>{l.status_label}</Badge>
                        </td>
                        <td data-l={status === 'QUOTATION_SENT' || status === 'NEGOTIATION' || status === 'WON' ? 'Quoted' : 'Source'} className="small">
                          {status === 'QUOTATION_SENT' || status === 'NEGOTIATION' || status === 'WON' ? <b>{rupees(l.quoted_amount) || '—'}</b> : l.source_label}
                        </td>
                        <td data-l="Assigned" className="small">{l.assigned_to_name || <span className="muted">—</span>}</td>
                        <td data-l="Next follow-up" className="small">{l.next_follow_up ? formatDateTime(l.next_follow_up) : <span className="muted">—</span>}</td>
                        <td data-l="Received" className="small muted" title={formatDateTime(l.created_at)}>
                          {timeAgo(l.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager count={data.count} page={page} onPage={(p) => update({ page: p })} noun={['lead', 'leads']} />
            </>
          )}
        </>
      )}
      {adding && <LeadForm onClose={() => setAdding(false)} onSaved={(lead) => nav(`/admin/leads/${lead.id}`)} />}
    </>
  )
}
