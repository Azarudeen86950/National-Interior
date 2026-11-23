import { useQuery } from '@tanstack/react-query'
import { AlarmClock, CheckCircle2, Inbox, Sparkles, TrendingUp } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { useContact } from '@/public/hooks'
import { api } from '@/shared/api/client'
import { useAuth } from '@/shared/auth/AuthContext'
import { formatDateTime, formatPhone, timeAgo } from '@/shared/format'

import DemoCard from '../components/DemoCard'
import { Badge, Empty, Loading, PageHead } from '../components/ui'

const STATUS_COLORS = { NEW: '#3f6a8f', CONTACTED: '#8a6a3b', SITE_VISIT: '#7a4f8c', QUOTATION_SENT: '#b7791f', NEGOTIATION: '#b3602a', WON: '#3f7d58', LOST: '#b04a35' }
const tip = { contentStyle: { borderRadius: 10, border: '1px solid #E9DFD2', fontSize: 13 } }

function Kpi({ label, value, icon: Icon, to, alert }) {
  const Comp = to ? Link : 'div'
  return (
    <Comp to={to} className={`kpi ${alert ? 'alert' : ''}`}>
      <span className="ic">
        <Icon size={18} />
      </span>
      <span className="lbl">{label}</span>
      <b>{value ?? '—'}</b>
    </Comp>
  )
}

/** Things still marked "To be confirmed" in the company details sheet. */
function SetupChecklist() {
  const { settings: s } = useContact()
  const { hasRole } = useAuth()
  if (!s || !hasRole('OWNER', 'MANAGER')) return null
  const items = [
    ['Phone number', s.phone],
    ['WhatsApp number', s.whatsapp],
    ['Email', s.email],
    ['Full address & PIN', s.address],
    ['Working hours', s.business_hours],
    ['Google Maps', s.map_embed_url || s.map_link],
    ['Owner photo', s.owner_photo],
  ]
  const missing = items.filter(([, v]) => !v)
  if (!missing.length) return null
  return (
    <div className="ad-card">
      <h2>Finish your website details</h2>
      <p className="muted small" style={{ marginBottom: 12 }}>
        These were “to be confirmed” in the company sheet. Add them so customers can reach you.
      </p>
      <div className="checklist">
        {items.map(([k, v]) => (
          <div key={k}>
            {v ? <CheckCircle2 size={16} className="y" /> : <AlarmClock size={16} className="x" />}
            {k}
          </div>
        ))}
      </div>
      <Link to="/admin/website/settings" className="abtn teak sm" style={{ marginTop: 14 }}>
        Add details
      </Link>
    </div>
  )
}

export default function DashboardPage() {
  const nav = useNavigate()
  const { user } = useAuth()
  const { data, isLoading } = useQuery({ queryKey: ['admin', 'dashboard'], queryFn: () => api.get('/analytics/dashboard/').then((r) => r.data) })
  if (isLoading || !data) return <Loading />
  const k = data.kpis
  const hour = new Date().getHours()

  return (
    <>
      <PageHead title={`Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${user.full_name.split(' ')[0]}`} sub="Here's how enquiries are moving." />
      <div className="ad-grid ad-g4">
        <Kpi label="New enquiries" value={k.new_leads} icon={Sparkles} to="/admin/enquiries?status=NEW" />
        <Kpi label="Open pipeline" value={k.open_leads} icon={Inbox} to="/admin/enquiries?open=true" />
        <Kpi label="This month" value={k.this_month} icon={TrendingUp} />
        <Kpi label="Follow-ups overdue" value={k.overdue_follow_ups} icon={AlarmClock} to="/admin/follow-ups" alert={k.overdue_follow_ups > 0} />
      </div>

      <div className="ad-split" style={{ marginTop: 16 }}>
        <div>
          <div className="ad-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <h2>Enquiries — last 12 months</h2>
              <span className="muted small">
                {k.total_leads} total · {k.won} won{k.conversion_rate != null ? ` · ${k.conversion_rate}% of closed` : ''}
              </span>
            </div>
            <div style={{ height: 240 }}>
              <ResponsiveContainer>
                <AreaChart data={data.monthly} margin={{ left: -20, right: 8, top: 10 }}>
                  <defs>
                    <linearGradient id="gl" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#A8734A" stopOpacity={0.35} />
                      <stop offset="1" stopColor="#A8734A" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#efe6da" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#7A6E64' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#7A6E64' }} axisLine={false} tickLine={false} />
                  <Tooltip {...tip} />
                  <Area type="monotone" dataKey="count" name="Enquiries" stroke="#A8734A" strokeWidth={2} fill="url(#gl)" isAnimationActive={false} />
                  <Area type="monotone" dataKey="won" name="Won" stroke="#5F7461" strokeWidth={2} fill="transparent" isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="ad-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
              <h2>Latest enquiries</h2>
              <Link to="/admin/enquiries" className="small" style={{ fontWeight: 700, color: 'var(--teak)' }}>
                View all →
              </Link>
            </div>
            {data.recent_leads.length ? (
              <table className="ad-table">
                <tbody>
                  {data.recent_leads.map((l) => (
                    <tr key={l.id} className="click" onClick={() => nav(`/admin/enquiries/${l.id}`)}>
                      <td>
                        <b>{l.name}</b>
                        <div className="muted small">{formatPhone(l.phone)}</div>
                      </td>
                      <td>{l.service_label || <span className="muted">—</span>}</td>
                      <td>
                        <Badge tone={l.status}>{l.status_label}</Badge>
                      </td>
                      <td className="muted small">{timeAgo(l.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <Empty>No enquiries yet. They will appear here as soon as someone fills the website form.</Empty>
            )}
          </div>
        </div>

        <div>
          <DemoCard />
          <SetupChecklist />
          <div className="ad-card">
            <h2>Due today & overdue</h2>
            {data.due_follow_ups.length ? (
              data.due_follow_ups.map((f) => (
                <Link to={`/admin/enquiries/${f.lead}`} className="fu-row" key={f.id}>
                  <span className={`when ${new Date(f.due_at) < new Date(new Date().setHours(0, 0, 0, 0)) ? 'late' : 'today'}`}>{formatDateTime(f.due_at)}</span>
                  <span style={{ minWidth: 0 }}>
                    <b>{f.kind_label}</b> · {f.lead_name}
                    {f.notes && <div className="muted small">{f.notes}</div>}
                  </span>
                </Link>
              ))
            ) : (
              <p className="muted small">Nothing due. 🎉</p>
            )}
          </div>
          <div className="ad-card">
            <h2>Pipeline</h2>
            {data.by_status.length ? (
              <div style={{ height: Math.max(120, data.by_status.length * 34) }}>
                <ResponsiveContainer>
                  <BarChart data={data.by_status} layout="vertical" margin={{ left: 10, right: 16 }}>
                    <XAxis type="number" hide allowDecimals={false} />
                    <YAxis type="category" dataKey="label" width={110} tick={{ fontSize: 12, fill: '#2C241E' }} axisLine={false} tickLine={false} />
                    <Tooltip {...tip} cursor={{ fill: '#f6efe6' }} />
                    <Bar dataKey="count" name="Enquiries" radius={[0, 6, 6, 0]} barSize={18} isAnimationActive={false}>
                      {data.by_status.map((r) => (
                        <Cell key={r.key} fill={STATUS_COLORS[r.key] || '#A8734A'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="muted small">No data yet.</p>
            )}
          </div>
          <div className="ad-card">
            <h2>Where enquiries come from</h2>
            {data.by_source.length ? (
              data.by_source.map((r) => (
                <div key={r.key} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f1e9de' }}>
                  <span>{r.label}</span>
                  <b>{r.count}</b>
                </div>
              ))
            ) : (
              <p className="muted small">No data yet.</p>
            )}
            {data.by_service.length > 0 && (
              <>
                <h3 style={{ margin: '18px 0 8px' }}>Most requested</h3>
                {data.by_service.map((r) => (
                  <div key={r.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f1e9de' }}>
                    <span>{r.label}</span>
                    <b>{r.count}</b>
                  </div>
                ))}
              </>
            )}
          </div>
          <div className="ad-card">
            <h2>Website</h2>
            <div className="ad-grid ad-g2" style={{ gap: 10 }}>
              {Object.entries(data.content).map(([key, n]) => (
                <div key={key} className="kpi" style={{ padding: 12 }}>
                  <span className="lbl" style={{ textTransform: 'capitalize' }}>
                    {key === 'posts' ? 'Journal posts' : key}
                  </span>
                  <b style={{ fontSize: '1.5rem' }}>{n}</b>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
