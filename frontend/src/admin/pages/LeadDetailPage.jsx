import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Bell, IndianRupee, Check, Eye, FileText, Plus, Flag, MapPin, MessageCircle, Pencil, Phone, PhoneCall, StickyNote, Trash2, UserCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'

import { api, apiErrorMessage } from '@/shared/api/client'
import { useAuth } from '@/shared/auth/AuthContext'
import { cx, formatDate, formatDateTime, formatPhone, rupees } from '@/shared/format'
import { future, maxLen, required, useValidation } from '@/shared/validate'

import { followUpPresets, NEEDS_DETAILS, NOTE_TEMPLATES, QuickChips, StatusModal, toLocalInput, useMoveLead } from '../components/leadKit'
import { openPdf } from '../quotes/api'
import QuotationsTab from '../quotes/QuotationsTab'
import LeadAccountsTab from '../accounts/LeadAccountsTab'
import { Badge, Btn, Empty, Field, Loading, Modal, PageHead, useToast } from '../components/ui'
import { ACTIVITY_KINDS, FOLLOW_UP_KINDS, LEAD_STATUSES } from '../labels'
import { LeadForm } from './LeadsPage'
import { useLeadQuotations } from '../queries'

const NOTE_RULES = { text: [required('Write a note first.'), maxLen(2000)] }
const FOLLOW_UP_RULES = { due_at: [required('Pick a date and time.'), future()], notes: [maxLen(300)] }
const OUTCOME_RULES = { outcome: [maxLen(300)] }

const KIND_ICON = { CREATED: Flag, STATUS: Check, ASSIGNED: UserCheck, NOTE: StickyNote, CALL: PhoneCall, WHATSAPP: MessageCircle, VISIT: MapPin, FOLLOW_UP: Bell }
const PIPELINE = LEAD_STATUSES.filter(([k]) => k !== 'LOST')

export default function LeadDetailPage() {
  const { id } = useParams()
  const nav = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const { hasRole } = useAuth()
  const key = ['admin', 'lead', id]
  const { data: lead, isLoading, isError } = useQuery({ queryKey: key, queryFn: () => api.get(`/crm/leads/${id}/`).then((r) => r.data) })
  const { data: team = [] } = useQuery({ queryKey: ['admin', 'team'], queryFn: () => api.get('/team/').then((r) => r.data) })
  const presets = followUpPresets()
  const [editing, setEditing] = useState(false)
  const [statusModal, setStatusModal] = useState(null)
  const [note, setNote] = useState({ kind: 'CALL', text: '' })
  const [fu, setFu] = useState({ due_at: presets[1][1], kind: 'CALL', notes: '' })
  const [completing, setCompleting] = useState(null)
  const nv = useValidation(NOTE_RULES)
  const fv = useValidation(FOLLOW_UP_RULES)
  const ov = useValidation(OUTCOME_RULES)
  const move = useMoveLead()
  const [params, setParams] = useSearchParams()
  const tab = ['quotations', 'accounts'].includes(params.get('tab')) ? params.get('tab') : 'overview'
  const setTab = (t) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true })
  const { data: quoteData } = useLeadQuotations(id)
  const quotes = quoteData?.results || []
  const latest = quotes[0]

  const act = useMutation({
    mutationFn: ({ path, body }) => api.post(`/crm/leads/${id}/${path}/`, body).then((r) => r.data),
    onSuccess: (data, vars) => {
      qc.setQueryData(key, data)
      qc.invalidateQueries({ queryKey: ['admin'], predicate: (q) => q.queryKey[1] !== 'lead' })
      toast(vars.msg || 'Saved')
    },
    onError: (e, vars) => (vars.path === 'follow-ups' ? fv : nv).fromServer(e) || toast(apiErrorMessage(e), 'bad'),
  })
  const complete = useMutation({
    mutationFn: ({ fid, outcome }) => api.post(`/crm/follow-ups/${fid}/complete/`, { outcome }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      setCompleting(null)
      toast('Follow-up done')
    },
    onError: (e) => ov.fromServer(e) || toast(apiErrorMessage(e), 'bad'),
  })
  const del = useMutation({
    mutationFn: () => api.delete(`/crm/leads/${id}/`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      toast('Lead deleted')
      nav('/admin/leads')
    },
    onError: (e) => toast(apiErrorMessage(e), 'bad'),
  })

  if (isLoading) return <Loading />
  if (isError || !lead) return <Empty>Lead not found.</Empty>

  const phoneDigits = lead.phone.replace(/\D/g, '')
  const wa = `https://wa.me/${phoneDigits}?text=${encodeURIComponent(`Hi ${lead.name}, this is National Interior regarding your enquiry${lead.service_label ? ` for ${lead.service_label}` : ''}.`)}`
  const waQuote = `https://wa.me/${phoneDigits}?text=${encodeURIComponent(
    [`Hi ${lead.name}, here is your quotation from National Interior${latest ? ` (${latest.number})` : ''}${lead.service_label ? ` for ${lead.service_label}` : ''}.`, latest && `Total: ${rupees(latest.total)} (incl. GST)`, 'I will share the PDF here.'].filter(Boolean).join('\n'),
  )}`
  const pending = lead.follow_ups.filter((f) => !f.is_done)
  const open = !['WON', 'LOST'].includes(lead.status)
  const today = new Date(new Date().setHours(0, 0, 0, 0))
  const stepIndex = PIPELINE.findIndex(([k]) => k === lead.status)

  const goTo = (status) => {
    if (status === lead.status) return
    const target = { status, label: LEAD_STATUSES.find(([k]) => k === status)[1] }
    if (NEEDS_DETAILS.includes(status)) setStatusModal(target)
    else move.mutate({ id: lead.id, body: { status } })
  }

  return (
    <>
      <Link to={lead.status === 'WON' ? '/admin/clients' : '/admin/leads'} className="muted small" style={{ display: 'inline-flex', gap: 6, alignItems: 'center', marginBottom: 12 }}>
        <ArrowLeft size={14} /> {lead.status === 'WON' ? 'All clients' : 'All leads'}
      </Link>
      <PageHead title={lead.name} sub={`Received ${formatDateTime(lead.created_at)} via ${lead.source_label}`}>
        <a className="abtn sec" href={`tel:${lead.phone}`}>
          <Phone size={16} /> Call
        </a>
        <a className="abtn sec" href={wa} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={16} /> WhatsApp
        </a>
        <Btn icon={Pencil} onClick={() => setEditing(true)}>
          Edit
        </Btn>
        {hasRole('OWNER') && <Btn kind="danger" icon={Trash2} onClick={() => window.confirm('Delete this lead and its history?') && del.mutate()} title="Delete" />}
      </PageHead>

      <div className="ad-card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
          <b className="small">Move this lead — tap a step</b>
          <span className="muted small">
            Now: <Badge tone={lead.status}>{lead.status_label}</Badge> since {formatDateTime(lead.status_changed_at)}
            {lead.lost_reason && ` — ${lead.lost_reason}`}
          </span>
        </div>
        <div className="stepper">
          {PIPELINE.map(([k, l], i) => (
            <button
              key={k}
              disabled={move.isPending}
              className={cx(lead.status === k && 'on', lead.status !== 'LOST' && i < stepIndex && 'done')}
              onClick={() => goTo(k)}
            >
              <span className="dot">{lead.status !== 'LOST' && i < stepIndex ? <Check size={12} /> : i + 1}</span>
              {l}
            </button>
          ))}
          <button className={cx('lost', lead.status === 'LOST' && 'on')} disabled={move.isPending} onClick={() => goTo('LOST')}>
            <span className="dot">✕</span>
            Lost
          </button>
        </div>
      </div>

      <div className="lead-tabs" role="tablist">
        <button role="tab" className={tab === 'overview' ? 'on' : ''} onClick={() => setTab('overview')}>
          Overview
        </button>
        <button role="tab" className={tab === 'quotations' ? 'on' : ''} onClick={() => setTab('quotations')}>
          <FileText size={15} /> Quotations {quotes.length > 0 && <span className="n">{quotes.length}</span>}
        </button>
        {hasRole('OWNER', 'MANAGER') && (
          <button role="tab" className={tab === 'accounts' ? 'on' : ''} onClick={() => setTab('accounts')}>
            <IndianRupee size={15} /> Invoices &amp; payments
          </button>
        )}
      </div>

      {tab === 'quotations' && <QuotationsTab lead={lead} />}
      {tab === 'accounts' && hasRole('OWNER', 'MANAGER') && <LeadAccountsTab lead={lead} />}
      {tab === 'overview' && (
      <div className="ad-split">
        <div>
          <div className="ad-card">
            <h2>Details</h2>
            <dl className="kv">
              <dt>Phone</dt>
              <dd>{formatPhone(lead.phone)}</dd>
              {lead.email && (
                <>
                  <dt>Email</dt>
                  <dd>{lead.email}</dd>
                </>
              )}
              <dt>Location</dt>
              <dd>{lead.location || '—'}</dd>
              <dt>Looking for</dt>
              <dd>{lead.service_label || lead.service_title || '—'}</dd>
              <dt>Material</dt>
              <dd>{lead.business_line ? <Badge tone={lead.business_line} plain>{lead.business_line_label}</Badge> : '—'}</dd>
              <dt>Property</dt>
              <dd>{lead.property_type_label || '—'}</dd>
              <dt>Budget</dt>
              <dd>{lead.budget || '—'}</dd>
              <dt>Timeline</dt>
              <dd>{lead.timeline || '—'}</dd>
              {lead.source_page && (
                <>
                  <dt>Sent from page</dt>
                  <dd>{lead.source_page}</dd>
                </>
              )}
            </dl>
            {lead.message && <div style={{ marginTop: 16, padding: 14, background: 'var(--soft)', borderRadius: 12, whiteSpace: 'pre-wrap' }}>{lead.message}</div>}
          </div>

          <div className="ad-card">
            <h2>Timeline</h2>
            <form
              className="ad-form"
              style={{ marginBottom: 20 }}
              noValidate
              onSubmit={(e) => {
                e.preventDefault()
                if (!nv.check(note)) return
                act.mutate({ path: 'activities', body: { ...note, text: note.text.trim() }, msg: 'Added to timeline' }, { onSuccess: () => setNote({ kind: note.kind, text: '' }) })
              }}
            >
              <div className="chips-f">
                {ACTIVITY_KINDS.map(([k, l]) => (
                  <button type="button" key={k} className={note.kind === k ? 'on' : ''} onClick={() => setNote({ ...note, kind: k })}>
                    {l}
                  </button>
                ))}
              </div>
              <QuickChips
                options={NOTE_TEMPLATES[note.kind]}
                value={note.text}
                onPick={(v) => {
                  setNote({ ...note, text: v })
                  nv.clear('text')
                }}
              />
              <Field error={nv.errors.text}>
                <textarea
                  className="ad-input"
                  rows={2}
                  maxLength={2000}
                  placeholder="Tap a note above or write your own"
                  aria-label="Note"
                  value={note.text}
                  onChange={(e) => {
                    setNote({ ...note, text: e.target.value })
                    nv.clear('text')
                  }}
                />
              </Field>
              <div>
                <Btn kind="pri" size="sm" type="submit" disabled={!note.text.trim() || act.isPending}>
                  Add to timeline
                </Btn>
              </div>
            </form>
            <div className="tl">
              {lead.activities.map((a) => {
                const Icon = KIND_ICON[a.kind] || StickyNote
                return (
                  <div className="it" key={a.id}>
                    <span className="dot">
                      <Icon size={14} />
                    </span>
                    <div>
                      <b className="small">{a.kind_label}</b>
                      <div className="txt">{a.text}</div>
                      <div className="meta">
                        {formatDateTime(a.created_at)}
                        {a.created_by_name && ` · ${a.created_by_name}`}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        <div>
          <div className={cx('ad-card', 'quote-card', latest && 'has')}>
            <h2 style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <FileText size={18} /> Quotation
            </h2>
            {latest ? (
              <>
                <div className="amt">{rupees(latest.total)}</div>
                <p className="muted small">
                  {latest.number} · {latest.status_label} · {formatDate(latest.date)}
                  {quotes.length > 1 && ` · ${quotes.length} quotations`}
                </p>
                <div className="abtns" style={{ marginTop: 14 }}>
                  <Btn size="sm" kind="teak" icon={FileText} onClick={() => setTab('quotations')}>
                    Open quotations
                  </Btn>
                  <Btn size="sm" icon={Eye} onClick={() => openPdf(latest).catch((e) => toast(apiErrorMessage(e), 'bad'))}>
                    View PDF
                  </Btn>
                  <a className="abtn sec sm" href={waQuote} target="_blank" rel="noopener noreferrer">
                    <MessageCircle size={14} /> Send on WhatsApp
                  </a>
                </div>
              </>
            ) : (
              <>
                <p className="muted small" style={{ marginBottom: 12 }}>
                  {lead.quoted_amount ? `Quick amount recorded: ${rupees(lead.quoted_amount)}. ` : ''}Create a detailed quotation with rooms, items, GST and payment schedule — ready as a PDF.
                </p>
                <Btn kind="teak" size="sm" icon={Plus} onClick={() => nav(`/admin/leads/${lead.id}/quotations/new`)}>
                  Create quotation
                </Btn>
              </>
            )}
          </div>

          <div className="ad-card">
            <h2>Assigned to</h2>
            <div className="qchips">
              <button type="button" className={!lead.assigned_to ? 'on' : ''} onClick={() => lead.assigned_to && act.mutate({ path: 'assign', body: { assigned_to: null }, msg: 'Unassigned' })}>
                Nobody
              </button>
              {team.map((u) => (
                <button
                  type="button"
                  key={u.id}
                  className={lead.assigned_to === u.id ? 'on' : ''}
                  onClick={() => lead.assigned_to !== u.id && act.mutate({ path: 'assign', body: { assigned_to: u.id }, msg: `Assigned to ${u.full_name}` })}
                >
                  {u.full_name}
                </button>
              ))}
            </div>
          </div>

          <div className="ad-card">
            <h2>Follow-ups</h2>
            {pending.length === 0 && <p className="muted small">No pending follow-ups.</p>}
            {pending.map((f) => (
              <div className="fu-row" key={f.id}>
                <span className={`when ${new Date(f.due_at) < today ? 'late' : new Date(f.due_at) < new Date(today.getTime() + 864e5) ? 'today' : ''}`}>{formatDateTime(f.due_at)}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b>{f.kind_label}</b>
                  {f.notes && <div className="muted small">{f.notes}</div>}
                  {f.assigned_to_name && <div className="muted small">→ {f.assigned_to_name}</div>}
                </span>
                <Btn size="sm" icon={Check} onClick={() => setCompleting({ id: f.id, outcome: '' })}>
                  Done
                </Btn>
              </div>
            ))}
            {open ? (
              <form
                className="ad-form"
                style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--line)' }}
                noValidate
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!fv.check(fu)) return
                  act.mutate({ path: 'follow-ups', body: { ...fu, due_at: new Date(fu.due_at).toISOString() }, msg: 'Follow-up scheduled' })
                }}
              >
                <b className="small">Schedule a follow-up</b>
                <div className="chips-f">
                  {FOLLOW_UP_KINDS.map(([k, l]) => (
                    <button type="button" key={k} className={fu.kind === k ? 'on' : ''} onClick={() => setFu({ ...fu, kind: k })}>
                      {l}
                    </button>
                  ))}
                </div>
                <QuickChips
                  options={presets.map(([l]) => l)}
                  value={presets.find(([, v]) => v === fu.due_at)?.[0]}
                  onPick={(l) => {
                    setFu({ ...fu, due_at: presets.find(([x]) => x === l)[1] })
                    fv.clear('due_at')
                  }}
                />
                <Field label="When" error={fv.errors.due_at}>
                  <input
                    type="datetime-local"
                    required
                    min={toLocalInput(new Date())}
                    value={fu.due_at}
                    onChange={(e) => {
                      setFu({ ...fu, due_at: e.target.value })
                      fv.clear('due_at')
                    }}
                  />
                </Field>
                <Field error={fv.errors.notes}>
                  <input
                    className="ad-input"
                    maxLength={300}
                    placeholder="Note (optional)"
                    aria-label="Follow-up note"
                    value={fu.notes}
                    onChange={(e) => {
                      setFu({ ...fu, notes: e.target.value })
                      fv.clear('notes')
                    }}
                  />
                </Field>
                <div>
                  <Btn kind="teak" size="sm" type="submit" disabled={act.isPending}>
                    Schedule
                  </Btn>
                </div>
              </form>
            ) : (
              <p className="muted small" style={{ marginTop: 10 }}>
                This lead is closed. Move it back to an open step to schedule follow-ups.
              </p>
            )}
            {lead.follow_ups.some((f) => f.is_done) && (
              <details style={{ marginTop: 14 }}>
                <summary className="small muted" style={{ cursor: 'pointer' }}>
                  Completed ({lead.follow_ups.filter((f) => f.is_done).length})
                </summary>
                {lead.follow_ups
                  .filter((f) => f.is_done)
                  .map((f) => (
                    <div className="fu-row" key={f.id}>
                      <span className="when">{formatDateTime(f.completed_at)}</span>
                      <span className="small">
                        <b>{f.kind_label}</b> {f.outcome && `— ${f.outcome}`}
                      </span>
                    </div>
                  ))}
              </details>
            )}
          </div>
        </div>
      </div>

      )}

      {editing && <LeadForm initial={lead} onClose={() => setEditing(false)} onSaved={() => setEditing(false)} />}
      {statusModal && <StatusModal lead={lead} target={statusModal} onClose={() => setStatusModal(null)} />}

      {completing && (
        <Modal
          title="Mark follow-up done"
          onClose={() => setCompleting(null)}
          footer={
            <>
              <Btn onClick={() => setCompleting(null)}>Cancel</Btn>
              <Btn kind="pri" disabled={complete.isPending} onClick={() => ov.check(completing) && complete.mutate({ fid: completing.id, outcome: completing.outcome.trim() })}>
                Done
              </Btn>
            </>
          }
        >
          <QuickChips
            options={['Spoke — interested', 'No answer', 'Site visit fixed', 'Quotation sent', 'Will call back']}
            value={completing.outcome}
            onPick={(v) => setCompleting({ ...completing, outcome: v })}
          />
          <Field label="Outcome (optional)" error={ov.errors.outcome}>
            <textarea autoFocus maxLength={300} value={completing.outcome} onChange={(e) => setCompleting({ ...completing, outcome: e.target.value })} placeholder="Tap above or type" />
          </Field>
        </Modal>
      )}
    </>
  )
}
