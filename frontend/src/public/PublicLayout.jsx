import '@/styles/site.css'

import { ArrowRight, LockKeyhole } from 'lucide-react'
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
  ['/services#materials', 'UPVC & Plywood'],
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
                {settings?.tagline || 'UPVC and Plywood interiors designed for modern Tamil Nadu homes.'} Based in {settings?.area || 'Podanur, Coimbatore'}, serving homes across{' '}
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
              <Link to="/admin/login" className="fbot-staff" rel="nofollow" reloadDocument>
                <LockKeyhole size={13} aria-hidden="true" /> Staff login
              </Link>
            </span>
          </div>
        </div>
      </footer>
    </div>
  )
}

const DEFAULT_DESCRIPTION =
  'UPVC and Plywood modular kitchens, wardrobes, windows & doors, TV units and full-home interiors from Podanur, Coimbatore — serving homes across Tamil Nadu.'
const DEFAULT_IMAGE = '/brand/logo.png'

/** Creates or updates <meta {attr}="{key}" content="…">, so the same tag is never added twice. */
const upsertMeta = (attr, key, content) => {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

const upsertCanonical = (href) => {
  let el = document.head.querySelector('link[rel="canonical"]')
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', 'canonical')
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

/** Search engines show ~155 characters; cut at a word boundary rather than mid-word. */
const clip = (text, max = 160) => {
  const t = (text || '').replace(/\s+/g, ' ').trim()
  return t.length <= max ? t : `${t.slice(0, max - 1).replace(/\s+\S*$/, '')}…`
}

const absolute = (url) => new URL(url, window.location.origin).href

/**
 * Title and meta tags for a public page: description, canonical URL, robots, Open Graph (WhatsApp /
 * Facebook previews) and Twitter card. The business name comes from Website details; pages without
 * their own description use "Site description for Google".
 *
 *   useTitle('About', { description: '…' })
 *   useTitle(service.seo_title || service.title, { description, image: service.cover_image })
 *   useTitle('Page not found', { noindex: true })
 */
export function useTitle(title, { description, image, noindex = false, type = 'website' } = {}) {
  const { data: s } = useSettings()
  const { pathname } = useLocation()
  const name = s?.business_name?.trim() || DEFAULT_BUSINESS_NAME
  useEffect(() => {
    // An admin-written SEO title may already contain the business name; don't add it twice.
    const full = !title ? `${name} — UPVC & Plywood Interiors, Coimbatore` : title.includes(name) ? title : `${title} — ${name}`
    const desc = clip(description || s?.seo_description || DEFAULT_DESCRIPTION)
    const img = absolute(image || DEFAULT_IMAGE)
    const url = window.location.origin + (pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/')

    document.title = full
    upsertMeta('name', 'description', desc)
    upsertMeta('name', 'robots', noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large')
    upsertCanonical(url)

    upsertMeta('property', 'og:title', full)
    upsertMeta('property', 'og:description', desc)
    upsertMeta('property', 'og:url', url)
    upsertMeta('property', 'og:type', type)
    upsertMeta('property', 'og:image', img)
    upsertMeta('property', 'og:site_name', name)
    upsertMeta('property', 'og:locale', 'en_IN')

    upsertMeta('name', 'twitter:card', 'summary_large_image')
    upsertMeta('name', 'twitter:title', full)
    upsertMeta('name', 'twitter:description', desc)
    upsertMeta('name', 'twitter:image', img)
  }, [title, name, description, image, noindex, type, pathname, s?.seo_description])
}
