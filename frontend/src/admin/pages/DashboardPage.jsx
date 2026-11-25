import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlarmClock,
  BarChart3,
  Check,
  CircleDollarSign,
  ClipboardCheck,
  FileText,
  Flag,
  HandCoins,
  Landmark,
  MessageCircle,
  Pencil,
  Phone,
  PhoneCall,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { api, apiErrorMessage } from '@/shared/api/client'
import { useAuth } from '@/shared/auth/AuthContext'
import { cx, formatDate, formatDateTime, formatPhone, timeAgo } from '@/shared/format'
import { maxLen, required, useValidation } from '@/shared/validate'

import { LeadPicker, Pager } from '../components/kit'
import { Btn, Drawer, Field, Loading, PageHead, Toggle, useToast } from '../components/ui'
import { useDashboard } from '../queries'
import { inr } from '../quotes/calc'

const iso = (d) => d.toLocaleDateString('en-CA')
const todayIso = () => iso(new Date())
const tomorrowIso = () => iso(new Date(Date.now() + 864e5))

function Block({ label, value, hint, icon: Icon, to, tone, onClick }) {
  const Comp = to ? Link : onClick ? 'button' : 'div'
  return (
    <Comp to={to} onClick={onClick} type={onClick ? 'button' : undefined} className={cx('kpi dash-kpi', tone)}>
      <span className="ic">
        <Icon size={18} />
      </span>
      <span className="lbl">{label}</span>
      <b>{value}</b>
      {hint && <span className="dash-hint">{hint}</span>}
    </Comp>
  )
}

/* ---------------- My tasks ---------------- */
const TASK_RULES = {
  title: [required('Say what needs doing.'), maxLen(200), (v) => (String(v || '').trim().length < 2 ? 'Say what needs doing.' : '')],
  notes: [maxLen(500)],
}

function dueLabel(t) {
  if (!t.due_date) return null
  const today = todayIso()
  if (t.due_date < today) return { text: `Overdue · ${formatDate(t.due_date)}`, tone: 'late' }
  if (t.due_date === today) return { text: 'Today', tone: 'today' }
  if (t.due_date === tomorrowIso()) return { text: 'Tomorrow', tone: '' }
  return { text: formatDate(t.due_date), tone: '' }
}

function TaskForm({ task, team, canAssign, onClose }) {
  const qc = useQueryClient()
  const toast = useToast()
  const { user } = useAuth()
  const editing = !!task?.id
  const [f, setF] = useState({ title: '', notes: '', due_date: todayIso(), is_urgent: false, assigned_to: user.id, ...task })
  const [lead, setLead] = useState(task?.lead ? { id: task.lead, name: task.lead_name } : null)
  const v = useValidation({
    ...TASK_RULES,
    due_date: [(d) => (!editing && d && d < todayIso() ? 'Pick today or a later date.' : '')],
  })
  const put = (k, val) => {
    setF((x) => ({ ...x, [k]: val }))
    v.clear(k)
  }
  const save = useMutation({
    mutationFn: () => {
      const body = { title: f.title.trim(), notes: f.notes.trim(), due_date: f.due_date || null, is_urgent: f.is_urgent, assigned_to: Number(f.assigned_to), lead: lead?.id ?? null }
      return (editing ? api.patch(`/crm/tasks/${task.id}/`, body) : api.post('/crm/tasks/', body)).then((r) => r.data)
    },
    onSuccess: (t) => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      toast(editing ? 'Task updated' : `Task added${t.assigned_to !== user.id ? ` for ${t.assigned_to_name}` : ''}`)
      onClose()
    },
    onError: (e) => v.fromServer(e) || toast(apiErrorMessage(e), 'bad'),
  })
  const submit = () => v.check(f) && save.mutate()
  return (
    <Drawer
      title={editing ? 'Edit task' : 'New task'}
      onClose={onClose}
      footer={
        <>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn kind="pri" disabled={save.isPending} onClick={submit}>
            {save.isPending ? 'Saving…' : 'Save'}
          </Btn>
        </>
      }
    >
      <form className="ad-form" noValidate onSubmit={(e) => (e.preventDefault(), submit())}>
        <Field label="What needs doing? *" error={v.errors.title}>
          <input maxLength={200} value={f.title} onChange={(e) => put('title', e.target.value)} autoFocus />
        </Field>
        <Field label="Due" error={v.errors.due_date}>
          <input type="date" min={editing ? undefined : todayIso()} value={f.due_date || ''} onChange={(e) => put('due_date', e.target.value)} />
        </Field>
        <div className="qchips">
          {[
            ['Today', todayIso()],
            ['Tomorrow', tomorrowIso()],
            ['No date', ''],
          ].map(([l, d]) => (
            <button type="button" key={l} className={(f.due_date || '') === d ? 'on' : ''} onClick={() => put('due_date', d)}>
              {l}
            </button>
          ))}
        </div>
        <Toggle checked={f.is_urgent} onChange={(val) => put('is_urgent', val)} label="Urgent" />
        {canAssign && (
          <Field label="For">
            <select value={f.assigned_to} onChange={(e) => put('assigned_to', e.target.value)}>
              {team.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.id === user.id ? `Me (${u.full_name})` : u.full_name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="About a lead (optional)">
          <LeadPicker value={lead} onChange={setLead} placeholder="Search a lead or client…" />
        </Field>
        <Field label="Notes" error={v.errors.notes}>
          <textarea rows={3} maxLength={500} value={f.notes} onChange={(e) => put('notes', e.target.value)} />
        </Field>
      </form>
    </Drawer>
  )
}

function TasksBlock() {
  const qc = useQueryClient()
  const toast = useToast()
  const { user, hasRole } = useAuth()
  const canAssign = hasRole('OWNER', 'MANAGER')
  const [scope, setScope] = useState('mine')
  const [page, setPage] = useState(1)
  const [quick, setQuick] = useState('')
  const [quickErr, setQuickErr] = useState('')
  const [editing, setEditing] = useState(null)
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'tasks', scope, page],
    queryFn: () => api.get('/crm/tasks/', { params: { scope, page, page_size: 15 } }).then((r) => r.data),
    placeholderData: (p) => p,
  })
  const { data: team = [] } = useQuery({ queryKey: ['admin', 'team'], queryFn: () => api.get('/team/').then((r) => r.data), enabled: canAssign })
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin'] })
  const add = useMutation({
    mutationFn: (title) => api.post('/crm/tasks/', { title, due_date: todayIso() }).then((r) => r.data),
    onSuccess: () => (setQuick(''), refresh()),
    onError: (e) => setQuickErr(apiErrorMessage(e)),
  })
  const tick = useMutation({
    mutationFn: (t) => api.patch(`/crm/tasks/${t.id}/`, { done: !t.is_done }).then((r) => r.data),
    onMutate: async (t) => {
      const key = ['admin', 'tasks', scope, page]
      await qc.cancelQueries({ queryKey: key })
      qc.setQueryData(key, (old) => old && { ...old, results: old.results.map((x) => (x.id === t.id ? { ...x, is_done: !t.is_done } : x)) })
    },
    onSettled: refresh,
    onError: (e) => toast(apiErrorMessage(e), 'bad'),
  })
  const del = useMutation({
    mutationFn: (t) => api.delete(`/crm/tasks/${t.id}/`),
    onSuccess: () => (refresh(), toast('Task deleted')),
    onError: (e) => toast(apiErrorMessage(e), 'bad'),
  })
  const submitQuick = (e) => {
    e.preventDefault()
    const t = quick.trim().replace(/\s+/g, ' ')
    if (t.length < 2) return setQuickErr('Type what needs doing.')
    if (t.length > 200) return setQuickErr('Keep it under 200 characters.')
    setQuickErr('')
    add.mutate(t)
  }
  const list = data?.results || []

  return (
    <div className="ad-card dash-tasks" id="my-tasks">
      <div className="dash-head">
        <h2>
          <ClipboardCheck size={18} /> {scope === 'team' ? 'Team tasks' : 'My tasks'}
        </h2>
        <div className="abtns">
          {canAssign && (
            <div className="seg" role="tablist" aria-label="Whose tasks">
              {[
                ['mine', 'Mine'],
                ['team', 'Team'],
              ].map(([k, l]) => (
                <button key={k} role="tab" aria-selected={scope === k} className={cx(scope === k && 'on')} onClick={() => (setScope(k), setPage(1))}>
                  {l}
                </button>
              ))}
            </div>
          )}
          <Btn size="sm" icon={Plus} onClick={() => setEditing({})}>
            New task
          </Btn>
        </div>
      </div>
      <form className="dash-quick" onSubmit={submitQuick} noValidate>
        <input
          className="ad-input"
          maxLength={200}
          value={quick}
          aria-label="Quick add a task for today"
          aria-invalid={quickErr ? 'true' : undefined}
          placeholder="Add a task for today and press Enter…"
          onChange={(e) => (setQuick(e.target.value), setQuickErr(''))}
        />
        <Btn kind="pri" type="submit" disabled={add.isPending}>
          Add
        </Btn>
      </form>
      {quickErr && (
        <span className="ferr-inline" role="alert">
          {quickErr}
        </span>
      )}
      {isLoading ? (
        <Loading />
      ) : !list.length ? (
        <p className="dash-empty">{scope === 'team' ? 'No open tasks for the team.' : 'Nothing on your list. Add a task above.'}</p>
      ) : (
        <ul className="task-list">
          {list.map((t) => {
            const due = dueLabel(t)
            return (
              <li key={t.id} className={cx(t.is_done && 'done')}>
                <button type="button" className="task-tick" aria-pressed={t.is_done} aria-label={t.is_done ? `Mark “${t.title}” not done` : `Mark “${t.title}” done`} onClick={() => tick.mutate(t)}>
                  {t.is_done && <Check size={14} />}
                </button>
                <div className="task-main">
                  <span className="task-title">{t.title}</span>
                  <span className="task-meta">
                    {t.is_urgent && !t.is_done && (
                      <span className="task-urgent">
                        <Flag size={11} /> Urgent
                      </span>
                    )}
                    {due && !t.is_done && <span className={cx('task-due', due.tone)}>{due.text}</span>}
                    {t.lead && <Link to={`/admin/leads/${t.lead}`}>{t.lead_name}</Link>}
                    {scope === 'team' && <span>{t.assigned_to === user.id ? 'Me' : t.assigned_to_name}</span>}
                    {t.notes && <span className="task-notes">{t.notes}</span>}
                  </span>
                </div>
                <div className="task-acts">
                  <Btn size="sm" kind="ghost" icon={Pencil} aria-label={`Edit “${t.title}”`} title="Edit" onClick={() => setEditing(t)} />
                  <Btn size="sm" kind="ghost" icon={Trash2} aria-label={`Delete “${t.title}”`} title="Delete" onClick={() => window.confirm(`Delete “${t.title}”?`) && del.mutate(t)} />
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {data && <Pager count={data.count} page={page} pageSize={15} onPage={setPage} noun={['task', 'tasks']} />}
      {editing && <TaskForm task={editing.id ? editing : null} team={team} canAssign={canAssign} onClose={() => setEditing(null)} />}
    </div>
  )
}

/* ---------------- My follow-ups due ---------------- */
function FollowUpsBlock({ items, count }) {
  const qc = useQueryClient()
  const toast = useToast()
  const done = useMutation({
    mutationFn: (f) => api.post(`/crm/follow-ups/${f.id}/complete/`, { outcome: '' }).then(() => f),
    onSuccess: (f) => (qc.invalidateQueries({ queryKey: ['admin'] }), toast(`${f.kind_label} with ${f.lead_name} done`)),
    onError: (e) => toast(apiErrorMessage(e), 'bad'),
  })
  const startOfToday = new Date(new Date().setHours(0, 0, 0, 0))
  return (
    <div className="ad-card">
      <div className="dash-head">
        <h2>
          <AlarmClock size={18} /> My follow-ups due {count > 0 && <span className="dash-count">{count}</span>}
        </h2>
        <Link to="/admin/follow-ups" className="dash-more">
          All follow-ups →
        </Link>
      </div>
      {items.length ? (
        items.map((f) => (
          <div className="fu-row" key={f.id}>
            <span className={`when ${new Date(f.due_at) < startOfToday ? 'late' : 'today'}`}>{new Date(f.due_at) < startOfToday ? formatDateTime(f.due_at) : new Date(f.due_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span>
            <span style={{ minWidth: 0, flex: 1 }}>
              <b>{f.kind_label}</b> · <Link to={`/admin/leads/${f.lead}`}>{f.lead_name}</Link>
              {f.notes && <div className="muted small">{f.notes}</div>}
            </span>
            <Btn size="sm" icon={Check} disabled={done.isPending} onClick={() => done.mutate(f)} aria-label={`Mark ${f.kind_label.toLowerCase()} with ${f.lead_name} done`}>
              Done
            </Btn>
          </div>
        ))
      ) : (
        <p className="dash-empty">Nothing due today. 🎉</p>
      )}
    </div>
  )
}

/* ---------------- Waiting for first call ---------------- */
function WaitingBlock({ items, count }) {
  const qc = useQueryClient()
  const toast = useToast()
  const contacted = useMutation({
    mutationFn: (l) => api.post(`/crm/leads/${l.id}/status/`, { status: 'CONTACTED', note: 'First call made (from the dashboard)' }).then((r) => r.data),
    onSuccess: (l) => (qc.invalidateQueries({ queryKey: ['admin'] }), toast(`${l.name} marked as contacted`)),
    onError: (e) => toast(apiErrorMessage(e), 'bad'),
  })
  return (
    <div className="ad-card">
      <div className="dash-head">
        <h2>
          <PhoneCall size={18} /> Waiting for first call {count > 0 && <span className="dash-count">{count}</span>}
        </h2>
        <Link to="/admin/leads?status=NEW" className="dash-more">
          All new leads →
        </Link>
      </div>
      {items.length ? (
        items.map((l) => {
          const hours = (Date.now() - new Date(l.created_at)) / 36e5
          const digits = l.phone.replace(/\D/g, '')
          return (
            <div className="wait-row" key={l.id}>
              <div className="wait-main">
                <Link to={`/admin/leads/${l.id}`}>
                  <b>{l.name}</b>
                </Link>
                <div className="muted small">
                  {l.service_label || 'No service picked'} · {l.source_label}
                </div>
                <span className={cx('wait-age', hours > 24 && 'late')}>Waiting {timeAgo(l.created_at).replace(/ ago$/, '')}</span>
              </div>
              <div className="wait-acts">
                <a className="abtn sec sm icon" href={`tel:+${digits}`} aria-label={`Call ${l.name} on ${formatPhone(l.phone)}`} title={formatPhone(l.phone)}>
                  <Phone size={14} />
                </a>
                <a className="abtn sec sm icon" href={`https://wa.me/${digits}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${l.name}`} title="WhatsApp">
                  <MessageCircle size={14} />
                </a>
                <Btn size="sm" kind="teak" disabled={contacted.isPending} onClick={() => contacted.mutate(l)}>
                  Called
                </Btn>
              </div>
            </div>
          )
        })
      ) : (
        <p className="dash-empty">Every new lead has had a first call.</p>
      )}
    </div>
  )
}

export default function DashboardPage() {
  const { user, hasRole } = useAuth()
  const { data, isLoading } = useDashboard()
  if (isLoading || !data) return <Loading />
  const k = data.kpis
  const m = data.money
  const hour = new Date().getHours()
  const gst = m ? Number(m.gst_payable_month) : 0

  return (
    <>
      <PageHead title={`Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${user.full_name.split(' ')[0]}`} sub="What needs your attention today.">
        <Link to="/admin/analytics" className="abtn sec">
          <BarChart3 size={16} /> Business analytics
        </Link>
      </PageHead>

      <div className="ad-grid ad-g3 dash-row">
        <Block label="New enquiries" value={k.new_enquiries} hint={`last 7 days · ${k.new_today} today`} icon={Sparkles} to="/admin/leads" />
        <Block
          label="Team follow-ups today"
          value={k.team_follow_ups_today}
          hint={k.overdue_follow_ups ? `${k.overdue_follow_ups} overdue` : 'none overdue'}
          tone={k.overdue_follow_ups ? 'alert-hint' : ''}
          icon={Users}
          to="/admin/follow-ups"
        />
        <Block
          label="My tasks today"
          value={k.my_tasks_today}
          hint={k.my_tasks_overdue ? `${k.my_tasks_overdue} overdue · ${k.my_tasks_open} open in all` : `${k.my_tasks_open} open in all`}
          tone={k.my_tasks_overdue ? 'alert-hint' : ''}
          icon={ClipboardCheck}
          onClick={() => document.getElementById('my-tasks')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        />
      </div>

      {m && hasRole('OWNER', 'MANAGER') && (
        <div className="ad-grid ad-g4 dash-row">
          <Block
            label="To collect"
            value={inr(m.to_collect, 0)}
            hint={Number(m.overdue) > 0 ? `${inr(m.overdue, 0)} overdue` : `${m.to_collect_invoices} unpaid invoice${m.to_collect_invoices === 1 ? '' : 's'}`}
            tone={Number(m.overdue) > 0 ? 'alert-hint' : ''}
            icon={HandCoins}
            to="/admin/accounts/invoices?payment=DUE"
          />
          <Block label="Collected this month" value={inr(m.collected_month, 0)} hint={`payments received in ${m.month_label}`} icon={CircleDollarSign} to="/admin/accounts/receipts" />
          <Block label="Invoiced this month" value={inr(m.invoiced_month, 0)} hint={`${m.invoices_month} invoice${m.invoices_month === 1 ? '' : 's'} issued in ${m.month_label}`} icon={FileText} to="/admin/accounts/invoices" />
          <Block
            label={gst >= 0 ? 'GST payable' : 'GST credit'}
            value={inr(Math.abs(gst), 0)}
            hint={`${m.month_label}: ${inr(m.gst_output_month, 0)} charged − ${inr(m.gst_input_month, 0)} paid`}
            icon={Landmark}
            to="/admin/accounts/reports"
          />
        </div>
      )}

      <div className="dash-split">
        <TasksBlock />
        <div className="dash-side">
          <FollowUpsBlock items={data.my_follow_ups} count={data.my_follow_ups_count} />
          <WaitingBlock items={data.waiting_first_call} count={data.waiting_first_call_count} />
        </div>
      </div>
    </>
  )
}
