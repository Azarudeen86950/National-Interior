import { AlarmClock, BarChart3, CheckCircle2, Inbox, Sparkles, TrendingUp } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { useContact } from '@/public/hooks'
import { useAuth } from '@/shared/auth/AuthContext'
import { formatDateTime, formatPhone, timeAgo } from '@/shared/format'

import { Badge, Empty, Loading, PageHead } from '../components/ui'
import { useDashboard } from '../queries'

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
  const { data, isLoading } = useDashboard()
  if (isLoading || !data) return <Loading />
  const k = data.kpis
  const hour = new Date().getHours()

  return (
    <>
      <PageHead title={`Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${user.full_name.split(' ')[0]}`} sub="What needs your attention today.">
        <Link to="/admin/analytics" className="abtn sec">
          <BarChart3 size={16} /> Business analytics
        </Link>
      </PageHead>
      <div className="ad-grid ad-g4">
        <Kpi label="New leads" value={k.new_leads} icon={Sparkles} to="/admin/leads?status=NEW" />
        <Kpi label="Open pipeline" value={k.open_leads} icon={Inbox} to="/admin/leads?open=true" />
        <Kpi label="This month" value={k.this_month} icon={TrendingUp} />
        <Kpi label="Follow-ups overdue" value={k.overdue_follow_ups} icon={AlarmClock} to="/admin/follow-ups" alert={k.overdue_follow_ups > 0} />
      </div>

      <div className="ad-split" style={{ marginTop: 16 }}>
        <div>
          <div className="ad-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
              <h2>Latest leads</h2>
              <Link to="/admin/leads" className="small" style={{ fontWeight: 700, color: 'var(--teak)' }}>
                View all →
              </Link>
            </div>
            {data.recent_leads.length ? (
              <div className="ad-scroll-x">
              <table className="ad-table">
                <tbody>
                  {data.recent_leads.map((l) => (
                    <tr key={l.id} className="click" onClick={() => nav(`/admin/leads/${l.id}`)}>
                      <td>
                        <b>{l.name}</b>
                        <div className="muted small">{formatPhone(l.phone)}</div>
                      </td>
                      <td className="hide-sm">{l.service_label || <span className="muted">—</span>}</td>
                      <td>
                        <Badge tone={l.status}>{l.status_label}</Badge>
                      </td>
                      <td className="muted small">{timeAgo(l.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            ) : (
              <Empty>No enquiries yet. They will appear here as soon as someone fills the website form.</Empty>
            )}
          </div>
        </div>

        <div>
          <SetupChecklist />
          <div className="ad-card">
            <h2>Due today & overdue</h2>
            {data.due_follow_ups.length ? (
              data.due_follow_ups.map((f) => (
                <Link to={`/admin/leads/${f.lead}`} className="fu-row" key={f.id}>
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
            <h2>Website</h2>
            <div className="ad-grid ad-g2" style={{ gap: 10 }}>
              {Object.entries(data.content).map(([key, n]) => (
                <div key={key} className="kpi" style={{ padding: 12 }}>
                  <span className="lbl" style={{ textTransform: 'capitalize' }}>
                    {key}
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
