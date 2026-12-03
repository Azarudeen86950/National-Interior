import { ArrowRight, Check, Droplets, LayoutGrid, Phone, ShieldCheck, Sparkles } from 'lucide-react'
import { Fragment, useMemo } from 'react'
import { Link } from 'react-router-dom'

import { renderArt } from '../art'
import { useContact, useCountUp, useParallax } from '../hooks'

/** A real photo when one is uploaded, otherwise the built-in illustrated artwork. */
export function Media({ image, art = 'kitchen', options, alt = '', className = '', parallax = false, eager = false }) {
  const svg = useMemo(() => (image ? null : renderArt(art, options)), [image, art, options])
  const ref = useParallax(0.06)
  const inner = image ? (
    <img src={image} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" />
  ) : (
    <div className="art" role="img" aria-label={alt || 'Illustration'} dangerouslySetInnerHTML={{ __html: svg }} />
  )
  return (
    <div className={`media ${className}`}>
      {parallax ? (
        <div ref={ref} className="parallax" style={{ width: '100%', height: '100%' }}>
          {inner}
        </div>
      ) : (
        inner
      )}
    </div>
  )
}

/**
 * The wide photo at the top of a service or project page. Phone photos are usually portrait, so instead of
 * cropping them to a thin slice the whole photo is shown, centred over a soft blurred copy of itself.
 * Without a photo it falls back to the illustration (with the gentle scroll effect).
 */
export function BannerPhoto({ image, art, options, alt }) {
  if (!image) return <Media art={art} options={options} alt={alt} parallax />
  return (
    <div className="media banner-photo">
      <img className="bp-fill" src={image} alt="" aria-hidden="true" loading="eager" decoding="async" />
      <img className="bp-main" src={image} alt={alt} loading="eager" decoding="async" />
    </div>
  )
}

export const TRUST_ICONS = { drop: Droplets, shield: ShieldCheck, spark: Sparkles, grid: LayoutGrid }
export const iconList = [Droplets, ShieldCheck, Sparkles, LayoutGrid]

export function SplitWords({ text, delay = 0 }) {
  return text.split(' ').map((w, i) => (
    <Fragment key={i}>
      {i > 0 && ' '}
      <span className="w">
        <span style={{ animationDelay: `${delay + i * 0.05}s` }}>{w}</span>
      </span>
    </Fragment>
  ))
}

/** Renders "Title. *Accent*" text: the part wrapped in *asterisks* becomes the italic teak accent. */
export function Accent({ text }) {
  const parts = String(text || '').split(/\*(.+?)\*/)
  return parts.map((p, i) => (i % 2 ? <em key={i}>{p}</em> : p))
}

export function PageHero({ crumbs = [], title, lead, children }) {
  return (
    <section className="phero">
      <div className="wrap">
        <div className="crumb rv-up">
          <Link to="/">Home</Link>
          {crumbs.map(([label, to]) => (
            <span key={label}>
              {' / '}
              {to ? <Link to={to}>{label}</Link> : label}
            </span>
          ))}
        </div>
        <h1 className="rv-up">
          <Accent text={title} />
        </h1>
        {lead && <p className="lead rv-up">{lead}</p>}
        {children}
      </div>
    </section>
  )
}

export function CtaBlock({ title }) {
  const { waUrl, telUrl, phone, settings, name } = useContact()
  const wa = waUrl()
  const heading = title || settings?.cta_title || 'Planning Your Dream Kitchen or Home Interiors?'
  const text = (
    settings?.cta_text ||
    'Let’s understand your space, requirements and budget. Speak with {business_name} to explore the right UPVC and Plywood solutions for your home.'
  ).replaceAll('{business_name}', name)
  // The three promises from Website → Services page, shortened to their titles ("Title: description").
  const points = (settings?.promises || [])
    .map((p) => String(p).split(':')[0].replaceAll('{business_name}', name).trim())
    .filter(Boolean)
    .slice(0, 3)
  return (
    <section className="flush">
      <div className="wrap">
        <div className="cta2 rv-up">
          <span className="cta2-blob b1" aria-hidden="true" />
          <span className="cta2-blob b2" aria-hidden="true" />
          <div className="cta2-copy">
            <span className="cta2-badge">
              <span className="pulse" aria-hidden="true" /> Free consultation
            </span>
            <h2>
              <Accent text={heading} />
            </h2>
            <p className="lead">{text}</p>
            {points.length > 0 && (
              <ul className="cta2-points">
                {points.map((p, i) => (
                  <li key={p} style={{ '--i': i }}>
                    <Check size={15} strokeWidth={2.6} /> {p}
                  </li>
                ))}
              </ul>
            )}
            <div className="row-btns">
              <Link to="/contact" className="btn btn-t cta2-main">
                Request a Free Consultation <ArrowRight size={16} className="ar" />
              </Link>
              {wa && (
                <a className="btn btn-wa" href={wa} target="_blank" rel="noopener noreferrer">
                  <WhatsAppIcon size={18} /> Chat on WhatsApp
                </a>
              )}
            </div>
          </div>
          <div className="cta2-visual">
            <div className="cta2-photo">
              <Media image={settings?.cta_image} art="kitchen" options={{ tone: 'day', layout: 'L' }} alt="A finished interior" parallax />
            </div>
            <div className="cta2-float free" aria-hidden="true">
              <b>Free</b>
              <span>consultation</span>
            </div>
            {telUrl && (
              <a className="cta2-float call" href={telUrl}>
                <span className="ic">
                  <Phone size={17} />
                </span>
                <span>
                  <small>Call us</small>
                  {phone}
                </span>
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export function Counter({ value, suffix = '+', label }) {
  const [ref, n] = useCountUp(value)
  return (
    <div ref={ref}>
      <b>
        {n}
        {suffix}
      </b>
      <span>{label}</span>
    </div>
  )
}

export function CheckList({ items }) {
  return (
    <ul className="chk">
      {items.map((t) => (
        <li key={t}>
          <Check size={18} />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  )
}

export function Skeleton({ h = 300, style }) {
  return <div className="skel" style={{ height: h, ...style }} />
}

export function WhatsAppIcon({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.7-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.2Z" />
    </svg>
  )
}
