import { ArrowRight, Check, FileText, Hammer, KeyRound, MessageCircle, Palette, Ruler } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { pad2 } from '@/shared/format'

import { LINES, useHome } from '../api'
import { BeforeAfter, HeroFilm, LineSwitch, ProjectGrid, Reviews, ServicesMosaic } from '../components/sections'
import { Accent, Counter, CtaBlock, iconList, Media, Skeleton, SplitWords } from '../components/ui'
import { useContact } from '../hooks'
import { introDelay } from '../intro'
import { useTitle } from '../PublicLayout'

const TRUST = ['Water-resistant materials', 'Termite-resistant solutions', 'Low-maintenance surfaces', 'Customised storage solutions']
const MARQUEE = ['Modular Kitchens', 'Wardrobes', 'Windows & Doors', 'TV Units', 'Pooja Units', 'Bathroom Vanities', 'Wall Panelling', 'Full Home Interiors']

const HOME_PROJECTS = 5

/** Icons for the six process steps, in order (consult, measure, design, quote, build, hand over). */
const STEP_ICONS = [MessageCircle, Ruler, Palette, FileText, Hammer, KeyRound]
/** Seconds the timeline line takes to draw; keep in step with --draw on .ptl in site.css. */
const PROCESS_DRAW_S = 1.4

/** "Best for kitchens, wet areas…" → "Kitchens, wet areas…" (the card already labels it "Best for"). */
const bestFor = (tagline = '') => {
  const t = tagline.replace(/^best for\s*/i, '')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/**
 * Strengths that set one material apart: advantages the other material(s) don't also list.
 * Shared ones (water/termite resistance) are already the homepage trust strip, so they are left out.
 */
const standout = (m, all) => {
  const shared = (m.advantages || []).filter((a) => all.every((o) => (o.advantages || []).includes(a)))
  const own = (m.advantages || []).filter((a) => !shared.includes(a))
  return (own.length ? own : m.advantages || []).slice(0, 3)
}

export default function HomePage() {
  useTitle('')
  const { data, isLoading } = useHome()
  const { settings: s } = useContact()
  const [line, setLine] = useState('UPVC')

  const services = useMemo(() => (data?.services || []).filter((x) => x.business_line === line), [data, line])
  // A teaser, not the gallery: five projects complete one row of the grid pattern (7+5, then 4+4+4).
  const projects = useMemo(() => (data?.projects || []).slice(0, HOME_PROJECTS), [data])
  const firstOurs = (data?.materials || []).filter((m) => m.is_ours)
  // Website details → Home page → Numbers: 0 hides a number, all 0 hides the row.
  const stats = s ? [[s.stat_projects, 'Projects completed'], [s.stat_years, 'Years of experience'], [s.stat_clients, 'Happy families']].filter(([v]) => v > 0) : []
  const [d] = useState(introDelay)

  return (
    <>
      <section className="hero">
        {data ? <HeroFilm slides={data.hero_slides} delay={Math.max(0, d - 0.5)} /> : <div className="film" />}
        <div className="wrap hero-c">
          <div className="loc fade-in" style={{ animationDelay: `${d}s` }}>
            <b />
            {s?.hero_location || 'Podanur, Coimbatore · Serving all of Tamil Nadu'}
          </div>
          <h1 className="split">
            <SplitWords text={s?.hero_title || 'Interiors That Stay Beautiful.'} delay={d + 0.1} />
            <br />
            <em style={{ color: '#E6C49B' }}>
              <SplitWords text={s?.hero_title_accent || 'Built for Everyday Living.'} delay={d + 0.3} />
            </em>
          </h1>
          <p className="lead fade-in" style={{ animationDelay: `${d + 0.55}s` }}>
            {s?.hero_subtitle}
          </p>
          <div className="fade-in row-btns" style={{ animationDelay: `${d + 0.7}s` }}>
            <Link to="/projects" className="btn btn-w">
              Explore Our Projects <ArrowRight size={16} className="ar" />
            </Link>
            <Link to="/contact" className="btn btn-o">
              Get a Free Consultation
            </Link>
          </div>
        </div>
        <div className="scroll-cue" aria-hidden="true" />
      </section>

      <section className="trust">
        <div className="wrap">
          {TRUST.map((t, i) => {
            const Icon = iconList[i]
            return (
              <div className="t" key={t}>
                <Icon size={26} strokeWidth={1.6} />
                {t}
              </div>
            )
          })}
        </div>
      </section>

      <section className="marquee" aria-hidden="true">
        <div className="mq">
          {[...MARQUEE, ...MARQUEE].map((m, i) => (
            <span key={i} className={i % 2 ? 'o' : ''}>
              {m}
            </span>
          ))}
        </div>
      </section>

      <section>
        <div className="wrap">
          <div className="head">
            <div>
              <span className="eyebrow">What we do</span>
              <h2 className="rv-up">
                Designed Around Your Home. <em>Built Around Your Needs.</em>
              </h2>
            </div>
            <div style={{ display: 'grid', gap: 18, justifyItems: 'start' }}>
              <p className="lead rv-up">Two specialist materials — UPVC and Plywood — planned, manufactured and installed by one team.</p>
              <LineSwitch options={LINES} value={line} onChange={setLine} />
            </div>
          </div>
          {isLoading ? <Skeleton h={600} /> : <ServicesMosaic services={services} />}
          <div style={{ marginTop: 34, textAlign: 'center' }}>
            <Link to="/services" className="link">
              View all services →
            </Link>
          </div>
        </div>
      </section>

      {firstOurs.length > 0 && (
        <section className="dark">
          <div className="wrap mat-teaser">
            <div>
              <span className="eyebrow">Why UPVC & Plywood</span>
              <h2 className="rv-up" style={{ margin: '16px 0 22px' }}>
                Two Materials, <em>Chosen for Tamil Nadu Homes.</em>
              </h2>
              <p className="lead rv-up">
                Humid monsoons and busy kitchens are hard on interiors. We use UPVC where water and termites are a risk, and the right grade of
                plywood everywhere else — and we&apos;ll tell you honestly where each one fits.
              </p>
              <Link to="/services#materials" className="btn btn-o" style={{ marginTop: 32, color: '#EFE6DA' }}>
                Compare materials <ArrowRight size={16} className="ar" />
              </Link>
            </div>
            <div className="mat-pair">
              {firstOurs.map((m, i) => (
                <article className="mat-card rv-up" key={m.id}>
                  <span className="idx">{pad2(i + 1)}</span>
                  <h3>{m.name}</h3>
                  <small className="lbl">Best for</small>
                  <p>{bestFor(m.tagline)}</p>
                  <div className="std">
                    <small className="lbl">Stands out for</small>
                    <ul>
                      {standout(m, firstOurs).map((a) => (
                        <li key={a}>
                          <Check size={15} strokeWidth={2.2} />
                          {a}
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <section>
        <div className="wrap">
          {(isLoading || projects.length > 0) && (
          <>
          <div className="head">
            <div>
              <span className="eyebrow">Featured projects</span>
              <h2 className="rv-up">
                Homes We&apos;ve <em>Recently Finished.</em>
              </h2>
            </div>
            <Link to="/projects" className="btn btn-o">
              View all projects <ArrowRight size={16} className="ar" />
            </Link>
          </div>
          {isLoading ? <Skeleton h={500} /> : <ProjectGrid projects={projects} />}
          </>
          )}
          <div className="grid2 transform-row">
            <div>
              <span className="eyebrow">Transformation</span>
              <h3 style={{ margin: '14px 0 12px', fontSize: '2.2rem' }}>Drag to see the change.</h3>
              <p className="lead">From swollen, termite-prone shutters to a wipe-clean kitchen that shrugs off water.</p>
              {s?.owner_name && (
                <div className="owner">
                  <div className="av">{s.owner_photo ? <img src={s.owner_photo} alt={s.owner_name} /> : s.owner_name[0]}</div>
                  <div>
                    <b>{s.owner_name}</b>
                    <br />
                    <small className="muted">{s.owner_title}</small>
                  </div>
                  <Link to="/about" className="link" style={{ marginLeft: 'auto' }}>
                    Our story →
                  </Link>
                </div>
              )}
            </div>
            <BeforeAfter before={s?.before_image} after={s?.after_image} />
          </div>
        </div>
      </section>

      {/* About teaser: heading, short intro and numbers all come from Website details. */}
      <section className="flush">
        <div className="wrap about">
          <div className="stack rv-up">
            <div className="a">
              <Media image={s?.about_image} art="kitchen" options={{ layout: 'Straight' }} parallax />
            </div>
            <div className="b">
              <Media image={s?.about_image_2} art="material" />
            </div>
            <div className="badge">
              <span>
                <b>2</b>materials
                <br />
                one team
              </span>
            </div>
          </div>
          <div>
            <span className="eyebrow">About {s?.business_name || 'us'}</span>
            <h2 className="rv-up" style={{ margin: '16px 0 22px' }}>
              <Accent text={s?.about_title || 'A Personal Approach to *Every Home.*'} />
            </h2>
            {s?.about_body && <p className="lead rv-up">{s.about_body}</p>}
            {stats.length > 0 && (
              <div className="stats">
                {stats.map(([v, l]) => (
                  <Counter key={l} value={v} label={l} />
                ))}
              </div>
            )}
            <Link to="/about" className="btn btn-o" style={{ marginTop: 30 }}>
              Our story <ArrowRight size={16} className="ar" />
            </Link>
          </div>
        </div>
      </section>

      {data?.process?.length > 0 && (
        <section className="sand">
          <div className="wrap">
            <div className="head">
              <div>
                <span className="eyebrow">How we work</span>
                <h2 className="rv-up">
                  From First Call to <em>Handover.</em>
                </h2>
              </div>
              <div className="head-side">
                <p className="lead rv-up">
                  {data.process.length === 6 ? 'Six' : data.process.length} steps and one accountable team — you always know what happens next, and
                  nothing starts until you approve the quote.
                </p>
                <Link to="/services#process" className="btn btn-p">
                  See the full process <ArrowRight size={16} className="ar" />
                </Link>
              </div>
            </div>
            {/* The line draws across on reveal; each node lights as the line reaches it (--d = its share of the draw). */}
            <ol className="ptl rv-up" style={{ '--n': data.process.length }}>
              {data.process.map((st, i) => {
                const Icon = STEP_ICONS[i] || Check
                return (
                  <li key={st.id ?? i} style={{ '--d': `${(i / Math.max(1, data.process.length - 1)) * PROCESS_DRAW_S}s` }}>
                    <span className="node" aria-hidden="true">
                      <Icon size={22} strokeWidth={1.6} />
                    </span>
                    <span className="tx">
                      <b>{pad2(i + 1)}</b>
                      <span className="t">{st.title}</span>
                    </span>
                  </li>
                )
              })}
            </ol>
          </div>
        </section>
      )}

      <Reviews items={(data?.testimonials || []).slice(0, 3)} />
      <div style={{ height: data?.testimonials?.length ? 0 : 'clamp(72px,10vw,140px)' }} />
      <CtaBlock />
    </>
  )
}
