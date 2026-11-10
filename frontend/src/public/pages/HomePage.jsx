import { ArrowRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { LINES, useHome } from '../api'
import { BeforeAfter, HeroFilm, InstaGrid, LineSwitch, MaterialCompare, ProcessSteps, ProjectFilters, ProjectGrid, Reviews, ServicesMosaic } from '../components/sections'
import { Accent, Counter, CtaBlock, iconList, Media, Skeleton, SplitWords } from '../components/ui'
import { PostCard } from '../components/pageSections'
import { useContact } from '../hooks'
import { introDelay } from '../intro'
import { useTitle } from '../PublicLayout'

const TRUST = ['Water-resistant materials', 'Termite-resistant solutions', 'Low-maintenance surfaces', 'Customised storage solutions']
const MARQUEE = ['Modular Kitchens', 'Wardrobes', 'Windows & Doors', 'TV Units', 'Pooja Units', 'Bathroom Vanities', 'Wall Panelling', 'Full Home Interiors']

export default function HomePage() {
  useTitle('')
  const { data, isLoading } = useHome()
  const { settings: s } = useContact()
  const [line, setLine] = useState('UPVC')
  const [filter, setFilter] = useState('ALL')

  const services = useMemo(() => (data?.services || []).filter((x) => x.business_line === line), [data, line])
  const projects = useMemo(() => (data?.projects || []).filter((p) => filter === 'ALL' || p.category === filter), [data, filter])
  const firstOurs = (data?.materials || []).filter((m) => m.is_ours)
  const stats = s ? [[s.stat_projects, 'Projects completed'], [s.stat_years, 'Years of experience'], [s.stat_clients, 'Happy families']].filter(([v]) => v > 0) : []
  const [d] = useState(introDelay)

  return (
    <>
      <section className="hero">
        {data ? <HeroFilm slides={data.hero_slides} delay={Math.max(0, d - 0.7)} /> : <div className="film" />}
        <div className="wrap hero-c">
          <div className="loc fade-in" style={{ animationDelay: `${d}s` }}>
            <b />
            {s?.hero_location || 'Podanur, Coimbatore · Serving all of Tamil Nadu'}
          </div>
          <h1 className="split">
            <SplitWords text={s?.hero_title || 'Interiors That Stay Beautiful.'} delay={d + 0.1} />
            <br />
            <em style={{ color: '#E6C49B' }}>
              <SplitWords text={s?.hero_title_accent || 'Built for Everyday Living.'} delay={d + 0.4} />
            </em>
          </h1>
          <p className="lead fade-in" style={{ animationDelay: `${d + 0.9}s` }}>
            {s?.hero_subtitle}
          </p>
          <div className="fade-in row-btns" style={{ animationDelay: `${d + 1.1}s` }}>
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
              <p className="lead rv-up">Two specialist materials — UPVC and Polywood — planned, manufactured and installed by one team.</p>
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

      {data?.materials?.length > 0 && (
        <section className="dark">
          <div className="wrap why">
            <div>
              <span className="eyebrow">Why UPVC & Polywood</span>
              <h2 className="rv-up" style={{ margin: '16px 0 22px' }}>
                A Smarter Approach to <em>Everyday</em> Interiors.
              </h2>
              <p className="lead rv-up">
                {firstOurs.length > 1 ? 'Both our materials' : 'Our material'} suit Tamil Nadu&apos;s humid climate and busy kitchens. They aren&apos;t right for
                everything — here is an honest comparison to help you choose.
              </p>
              <div className="points">
                <div>
                  <b>01</b>
                  <span>Water-resistant body for sink and wet zones</span>
                </div>
                <div>
                  <b>02</b>
                  <span>Termite-resistant — no treatment cycles</span>
                </div>
                <div>
                  <b>03</b>
                  <span>Wipe-clean, low-maintenance surfaces</span>
                </div>
              </div>
              <Link to="/services#materials" className="btn btn-o" style={{ marginTop: 30, color: '#EFE6DA' }}>
                Compare materials <ArrowRight size={16} className="ar" />
              </Link>
            </div>
            <MaterialCompare materials={data.materials} />
          </div>
        </section>
      )}

      <section>
        <div className="wrap">
          <div className="head">
            <div>
              <span className="eyebrow">Featured projects</span>
              <h2 className="rv-up">
                Real Homes. <em>Real Transformations.</em>
              </h2>
            </div>
            <ProjectFilters value={filter} onChange={setFilter} projects={data?.projects || []} />
          </div>
          {isLoading ? <Skeleton h={500} /> : <ProjectGrid projects={projects} key={filter} />}
          <div style={{ marginTop: 70 }} className="grid2">
            <div>
              <span className="eyebrow">Transformation</span>
              <h3 style={{ margin: '14px 0 12px', fontSize: '2.2rem' }}>Drag to see the change.</h3>
              <p className="lead">From swollen, termite-prone shutters to a wipe-clean kitchen that shrugs off water.</p>
              <Link to="/projects" className="btn btn-p" style={{ marginTop: 24 }}>
                View all projects <ArrowRight size={16} className="ar" />
              </Link>
            </div>
            <BeforeAfter before={s?.before_image} after={s?.after_image} />
          </div>
        </div>
      </section>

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
            <span className="eyebrow">About National Interior</span>
            <h2 className="rv-up" style={{ margin: '16px 0 22px' }}>
              <Accent text={s?.about_title?.includes('*') ? s.about_title : 'A Personal Approach to *Every Home.*'} />
            </h2>
            <p className="lead rv-up">{s?.about_body}</p>
            {stats.length > 0 && (
              <div className="stats">
                {stats.map(([v, l]) => (
                  <Counter key={l} value={v} label={l} />
                ))}
              </div>
            )}
            <div className="owner">
              <div className="av">{s?.owner_photo ? <img src={s.owner_photo} alt={s.owner_name} /> : (s?.owner_name || 'A')[0]}</div>
              <div>
                <b>{s?.owner_name}</b>
                <br />
                <small className="muted">{s?.owner_title}</small>
              </div>
              <Link to="/about" className="link" style={{ marginLeft: 'auto' }}>
                Our story →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {data?.process?.length > 0 && (
        <section className="sand">
          <div className="wrap proc">
            <div className="sticky">
              <span className="eyebrow">Our process</span>
              <h2 className="rv-up" style={{ margin: '16px 0 22px' }}>
                {data.process.length === 6 ? 'Six' : data.process.length} Clear Steps, <em>No Surprises.</em>
              </h2>
              <p className="lead">From first call to handover, you always know what happens next.</p>
              <Link to="/services#process" className="btn btn-p" style={{ marginTop: 28 }}>
                See the full process <ArrowRight size={16} className="ar" />
              </Link>
            </div>
            <ProcessSteps steps={data.process} />
          </div>
        </section>
      )}

      <Reviews items={data?.testimonials || []} />
      <div style={{ height: data?.testimonials?.length ? 0 : 'clamp(72px,10vw,140px)' }} />
      <InstaGrid reels={data?.reels || []} handle={s?.instagram_handle} url={s?.instagram_url} />
      {data?.posts?.length > 0 && (
        <section>
          <div className="wrap">
            <div className="head">
              <div>
                <span className="eyebrow">From the journal</span>
                <h2 className="rv-up">
                  Notes on <em>Better Homes.</em>
                </h2>
              </div>
              <Link to="/projects#journal" className="btn btn-o">
                All articles <ArrowRight size={16} className="ar" />
              </Link>
            </div>
            <div className="grid3">
              {data.posts.map((p) => (
                <PostCard key={p.slug} p={p} />
              ))}
            </div>
          </div>
        </section>
      )}
      <CtaBlock />
    </>
  )
}
