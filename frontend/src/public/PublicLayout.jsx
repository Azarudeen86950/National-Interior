import '@/styles/site.css'

import { ArrowRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'

import { formatPhone } from '@/shared/format'

import { useServices, useSettings } from './api'
import { WhatsAppIcon } from './components/ui'
import { DEFAULT_BUSINESS_NAME, useContact, useRevealObserver } from './hooks'
import { claimIntro } from './intro'

const MENU = [
  ['/', 'Home'],
  ['/about', 'About'],
  ['/services', 'Services'],
  ['/projects', 'Projects'],
  ['/contact', 'Contact'],
]

/** Footer "Explore" links — includes the sections that live inside Services and Projects. */
const EXPLORE = [
  ['/about', 'About'],
  ['/services', 'Services'],
  ['/services#materials', 'UPVC & Polywood'],
  ['/services#process', 'Our Process'],
  ['/projects', 'Projects'],
  ['/projects#reviews', 'Reviews'],
  ['/contact', 'Contact'],
]

export default function PublicLayout() {
  const { pathname, hash } = useLocation()
  const mainRef = useRef(null)
  const progRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [solid, setSolid] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [curtain] = useState(() => claimIntro(pathname === '/'))
  const { settings, waUrl, telUrl, instagram } = useContact()
  const { data: services = [] } = useServices()
  const isHome = pathname === '/'

  useRevealObserver(mainRef, pathname)

  useEffect(() => {
    setOpen(false)
    if (!hash) {
      window.scrollTo({ top: 0, behavior: 'instant' })
      return undefined
    }
    // Section links (e.g. /services#process): wait for the section to render, let data settle, then glide to it.
    let tries = 0
    let found = 0
    const id = decodeURIComponent(hash.slice(1))
    const timer = setInterval(() => {
      const el = document.getElementById(id)
      if (el && ++found > 3) {
        clearInterval(timer)
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      } else if (++tries > 50) clearInterval(timer)
    }, 100)
    return () => clearInterval(timer)
  }, [pathname, hash])

  useEffect(() => {
    document.body.classList.toggle('mopen', open)
    return () => document.body.classList.remove('mopen')
  }, [open])

  useEffect(() => {
    let last = 0
    const on = () => {
      const y = window.scrollY
      setSolid(y > 40)
      setHidden(y > 500 && y > last + 4 ? true : y < last - 4 ? false : (h) => h)
      last = y
      const max = document.documentElement.scrollHeight - innerHeight
      if (progRef.current) progRef.current.style.transform = `scaleX(${max > 0 ? y / max : 0})`
    }
    on()
    addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [])

  const wa = waUrl()
  const name = settings?.business_name?.trim() || DEFAULT_BUSINESS_NAME

  return (
    <div className="site">
      {curtain && (
        <div className="curtain" aria-hidden="true">
          <div className="mark">
            <img src="/brand/logo-light.png" alt={name} />
          </div>
          <div className="bar" />
        </div>
      )}
      <div className="sprog" ref={progRef} />
      <header className={`nav ${solid ? 'solid' : ''} ${isHome ? 'hero-mode' : ''} ${hidden && !open ? 'hidden' : ''}`}>
        <div className="wrap">
          <Link to="/" className="logo" aria-label={`${name} home`}>
            <img className="dk" src="/brand/logo.png" alt={name} />
            <img className="lt" src="/brand/logo-light.png" alt="" aria-hidden="true" />
          </Link>
          <nav className="menu" aria-label="Main">
            {MENU.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
                {label}
              </NavLink>
            ))}
          </nav>
          <Link to="/contact" className="btn btn-p cta-d">
            Get a free consultation
          </Link>
          <button className="burger" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <span />
            <span />
          </button>
        </div>
      </header>

      <div className="mobile" aria-hidden={!open}>
        {MENU.map(([to, label], i) => (
          <Link key={to} to={to} style={{ transitionDelay: `${0.15 + i * 0.04}s` }} tabIndex={open ? 0 : -1}>
            {label}
          </Link>
        ))}
        <Link to="/contact" className="btn btn-t" tabIndex={open ? 0 : -1}>
          Get a free consultation <ArrowRight size={16} />
        </Link>
        <div className="mfoot">
          {settings?.area}
          {settings?.phone && <div>{formatPhone(settings.phone)}</div>}
        </div>
      </div>

      {wa && (
        <a className="wa" href={wa} target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp">
          <WhatsAppIcon />
        </a>
      )}

      <main ref={mainRef} key={pathname} className="page">
        <Outlet />
      </main>

      <footer className="foot">
        <div className="wrap">
          <div className="fgrid">
            <div>
              <Link to="/" className="logo foot-logo" aria-label={`${name} home`}>
                <img src="/brand/logo-light.png" alt={name} />
              </Link>
              <p style={{ marginTop: 18, maxWidth: '36ch', fontSize: '.93rem' }}>
                {settings?.tagline || 'UPVC and Polywood interiors designed for modern Tamil Nadu homes.'} Based in {settings?.area || 'Podanur, Coimbatore'}, serving homes across{' '}
                {settings?.service_area?.replace(/^All of /, '') || 'Tamil Nadu'}.
              </p>
            </div>
            <div>
              <h4>Explore</h4>
              <ul>
                {EXPLORE.map(([to, label]) => (
                  <li key={to}>
                    <Link to={to}>{label}</Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4>Services</h4>
              <ul>
                {services.slice(0, 7).map((s) => (
                  <li key={s.slug}>
                    <Link to={`/services/${s.slug}`}>{s.title}</Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4>Contact</h4>
              <ul>
                <li>{settings?.address || settings?.area || 'Podanur, Coimbatore, Tamil Nadu'}</li>
                {settings?.business_hours && <li>{settings.business_hours}</li>}
                {telUrl && (
                  <li>
                    <a href={telUrl}>{formatPhone(settings.phone)}</a>
                  </li>
                )}
                {settings?.email && (
                  <li>
                    <a href={`mailto:${settings.email}`}>{settings.email}</a>
                  </li>
                )}
                <li>
                  <a href={instagram} target="_blank" rel="noopener noreferrer">
                    Instagram {settings?.instagram_handle}
                  </a>
                </li>
                {settings?.facebook_url && (
                  <li>
                    <a href={settings.facebook_url} target="_blank" rel="noopener noreferrer">
                      Facebook
                    </a>
                  </li>
                )}
                {settings?.youtube_url && (
                  <li>
                    <a href={settings.youtube_url} target="_blank" rel="noopener noreferrer">
                      YouTube
                    </a>
                  </li>
                )}
                {wa && (
                  <li>
                    <a href={wa} target="_blank" rel="noopener noreferrer">
                      WhatsApp
                    </a>
                  </li>
                )}
              </ul>
            </div>
          </div>
          <div className="big" aria-hidden="true">
            {name.split('').map((c, i) => (
              <span key={i} style={{ transitionDelay: `${i * 0.02}s` }}>
                {c === ' ' ? ' ' : c}
              </span>
            ))}
          </div>
          <div className="fbot">
            <span className="fbot-copy">
              © {new Date().getFullYear()} {name}. All rights reserved.
            </span>
            <span className="fbot-credit">
              Designed and built by{' '}
              <a href="https://haizotech.com/" target="_blank" rel="noopener noreferrer">
                HaizoTech
              </a>
            </span>
            <span className="fbot-legal">
              <Link to="/privacy-policy">Privacy policy</Link>
              <Link to="/terms-and-conditions">Terms &amp; conditions</Link>
            </span>
          </div>
        </div>
      </footer>
    </div>
  )
}

const setMeta = (selector, content) => {
  const el = document.head.querySelector(selector)
  if (el && content) el.setAttribute('content', content)
}

/**
 * Browser-tab title and search description, from Website details: the business name in every title,
 * and "Site description for Google" as the page's meta description.
 */
export function useTitle(title) {
  const { data: s } = useSettings()
  const name = s?.business_name?.trim() || DEFAULT_BUSINESS_NAME
  useEffect(() => {
    const full = title ? `${title} — ${name}` : `${name} — UPVC & Polywood Interiors, Coimbatore`
    document.title = full
    setMeta('meta[property="og:title"]', full)
    setMeta('meta[name="description"]', s?.seo_description)
    setMeta('meta[property="og:description"]', s?.seo_description)
  }, [title, name, s?.seo_description])
}
