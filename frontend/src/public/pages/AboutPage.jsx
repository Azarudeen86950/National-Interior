import { ArrowRight, Ruler, ScrollText, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Accent, Counter, CtaBlock, Media, PageHero } from '../components/ui'
import { useContact } from '../hooks'
import { useTitle } from '../PublicLayout'

const VALUES = [
  ['Transparent', 'Itemised quotations and honest advice — including when UPVC or Plywood isn’t the right choice.'],
  ['Practical', 'Designs planned around cooking habits, storage needs and Tamil Nadu weather.'],
  ['Personal', 'The owner stays involved from consultation to handover.'],
]
/** Transparent → itemised quote, Practical → measured to your space, Personal → the owner. */
const VALUE_ICONS = [ScrollText, Ruler, UserRound]

export default function AboutPage() {
  useTitle('About', {
    description: 'Meet the Podanur, Coimbatore team behind our UPVC and Plywood interiors — how we design, build and install kitchens, wardrobes and full homes across Tamil Nadu.',
  })
  const { settings: s, waUrl, instagram } = useContact()
  const story = (s?.about_story || '').split(/\n\s*\n/).filter(Boolean)
  const stats = s ? [[s.stat_projects, 'Projects completed'], [s.stat_years, 'Years of experience'], [s.stat_clients, 'Happy families']].filter(([v]) => v > 0) : []
  const wa = waUrl(`Hi ${s?.owner_name || 'Azar'}, I'd like to talk about my home interiors.`)

  return (
    <>
      <PageHero
        crumbs={[['About']]}
        title={s?.about_title?.includes('*') ? s.about_title : 'A Personal Approach to *Every Home.*'}
        lead="Tamil Nadu homes need interiors that handle water, termites and daily use — and still look beautiful years later."
      />
      <section className="flush">
        <div className="wrap">
          <div className="banner rv-clip">
            <Media image={s?.about_image} art="home" parallax />
          </div>
        </div>
      </section>

      <section>
        <div className="wrap grid2">
          <div className="story-l">
            <span className="eyebrow">Our story</span>
            <h2 className="rv-up" style={{ marginTop: 16 }}>
              Two materials. <em>Done properly.</em>
            </h2>
            {stats.length > 0 && (
              <div className="stats">
                {stats.map(([v, l]) => (
                  <Counter key={l} value={v} label={l} />
                ))}
              </div>
            )}
          </div>
          <div>
            {story.map((p, i) => (
              <p key={i} className="lead rv-up" style={{ marginTop: i ? 18 : 0 }}>
                {p}
              </p>
            ))}
            <table className="spec rv-up" style={{ marginTop: 30 }}>
              <tbody>
                <tr>
                  <td>Based in</td>
                  <td>{s?.area}</td>
                </tr>
                <tr>
                  <td>Service area</td>
                  <td>{s?.service_area}</td>
                </tr>
                <tr>
                  <td>Works</td>
                  <td>UPVC works · Plywood works</td>
                </tr>
                {s?.year_established && (
                  <tr>
                    <td>Established</td>
                    <td>{s.year_established}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="dark">
        <div className="wrap">
          <div className="head">
            <div>
              <span className="eyebrow">What we value</span>
              <h2 className="rv-up" style={{ marginTop: 16, maxWidth: '16ch' }}>
                How We Work <em>With You.</em>
              </h2>
            </div>
            <p className="lead rv-up" style={{ maxWidth: '40ch' }}>
              Three promises behind every kitchen, wardrobe and window we fit.
            </p>
          </div>
          <div className="mat-pair val-grid">
            {VALUES.map(([t, d], i) => {
              const Icon = VALUE_ICONS[i]
              return (
                <article className="mat-card rv-up" key={t}>
                  <span className="ic">
                    <Icon size={22} strokeWidth={1.6} />
                  </span>
                  <h3>{t}</h3>
                  <p>{d}</p>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      <section>
        <div className="wrap about">
          <div>
            <span className="eyebrow">Meet the owner</span>
            <h2 className="rv-up" style={{ margin: '16px 0 20px' }}>
              {s?.owner_name}
            </h2>
            <p className="lead">
              {s?.owner_name?.split(' ')[0] || 'Azar'} leads every project personally and shares practical advice in Tamil on Instagram — kitchen walkthroughs,
              before-and-afters and honest UPVC vs Plywood demos.
            </p>
            <div className="row-btns" style={{ marginTop: 28 }}>
              <a href={instagram} target="_blank" rel="noopener noreferrer" className="btn btn-o">
                Watch on Instagram
              </a>
              {wa && (
                <a className="btn btn-wa" href={wa} target="_blank" rel="noopener noreferrer">
                  Talk to {s?.owner_name?.split(' ')[0] || 'Azar'} on WhatsApp
                </a>
              )}
            </div>
          </div>
          <div className="stack rv-up">
            <div className="a">
              <Media image={s?.owner_photo} art="wardrobe" />
            </div>
            <div className="b">
              <Media image={s?.about_image_2} art="windowArt" />
            </div>
          </div>
        </div>
      </section>

      <section className="sand">
        <div className="wrap why">
          <div>
            <span className="eyebrow">Our materials</span>
            <h2 className="rv-up" style={{ margin: '16px 0 22px' }}>
              <Accent text="Honest advice on *every* material." />
            </h2>
          </div>
          <div>
            <p className="lead">
              We compare UPVC and Plywood openly with each other and with aluminium — including where they aren&apos;t the right choice — so you can decide with
              confidence.
            </p>
            <Link to="/services#materials" className="btn btn-p" style={{ marginTop: 28 }}>
              See the material comparison <ArrowRight size={16} className="ar" />
            </Link>
          </div>
        </div>
      </section>
      <div style={{ height: 'clamp(72px,10vw,140px)' }} />
      <CtaBlock />
    </>
  )
}
