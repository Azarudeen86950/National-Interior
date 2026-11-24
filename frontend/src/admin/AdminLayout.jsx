import { BarChart3, ExternalLink, Globe, Inbox, IndianRupee, LayoutDashboard, LogOut, Menu, UserCircle, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'

import { useAuth } from '@/shared/auth/AuthContext'
import { cx } from '@/shared/format'

import { label, ROLES } from './labels'
import { useDashboard } from './queries'

export default function AdminLayout() {
  const { user, logout, hasRole } = useAuth()
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const nav = useNavigate()
  useEffect(() => setOpen(false), [pathname])

  const { data: counts } = useDashboard({ select: (d) => d.kpis, refetchInterval: 60_000 })

  return (
    <div className={cx('ad-shell', open && 'nav-open')}>
      {open && <div className="ad-ov" onClick={() => setOpen(false)} style={{ zIndex: 55 }} />}
      <aside className="ad-side">
        <div className="ad-brand">
          <img src="/brand/logo-light.png" alt="National Interior" />
          <small>Admin panel</small>
        </div>
        <NavLink to="/admin" end>
          <LayoutDashboard size={17} /> Dashboard
        </NavLink>
        <NavLink to="/admin/analytics">
          <BarChart3 size={17} /> Business analytics
        </NavLink>
        <NavLink to="/admin/leads" className={() => (/^\/admin\/(leads|clients|follow-ups)/.test(pathname) ? 'active' : '')}>
          <Inbox size={17} /> Leads &amp; clients
          {(counts?.new_leads || 0) + (counts?.overdue_follow_ups || 0) + (counts?.today_follow_ups || 0) > 0 && (
            <span className="cnt" title={`${counts.new_leads} new leads · ${counts.overdue_follow_ups + counts.today_follow_ups} follow-ups due`}>
              {counts.new_leads + counts.overdue_follow_ups + counts.today_follow_ups}
            </span>
          )}
        </NavLink>
        <NavLink to="/admin/accounts" className={() => (pathname.startsWith('/admin/accounts') ? 'active' : '')}>
          <IndianRupee size={17} /> Accounts &amp; billing
        </NavLink>
        {hasRole('OWNER', 'MANAGER') && (
          <NavLink to="/admin/website/settings" className={() => (pathname.startsWith('/admin/website') ? 'active' : '')}>
            <Globe size={17} /> Website
          </NavLink>
        )}
        <div className="ad-side-foot">
          {hasRole('OWNER') && (
            <NavLink to="/admin/team">
              <Users size={17} /> Team
            </NavLink>
          )}
          <NavLink to="/admin/profile">
            <UserCircle size={17} /> My profile
          </NavLink>
          <a href="/" target="_blank" rel="noopener noreferrer">
            <ExternalLink size={17} /> View website
          </a>
          <a
            href="#logout"
            onClick={async (e) => {
              e.preventDefault()
              await logout()
              nav('/admin/login')
            }}
          >
            <LogOut size={17} /> Log out
          </a>
        </div>
      </aside>
      <div className="ad-main">
        <div className="ad-top">
          <button className="ad-burger" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu size={18} />
          </button>
          <span className="muted small">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <div className="who">
            <div style={{ textAlign: 'right' }}>
              <b>{user.full_name}</b>
              <div className="muted small">{label(ROLES, user.role)}</div>
            </div>
            <div className="av">{user.full_name[0]}</div>
          </div>
        </div>
        <div className="ad-content" key={pathname}>
          <Outlet />
        </div>
      </div>
    </div>
  )
}
