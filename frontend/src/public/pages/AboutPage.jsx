import { useHome } from '../api'
import { MaterialCompare } from '../components/sections'
import { Accent, Counter, CtaBlock, Media, PageHero } from '../components/ui'
import { useContact } from '../hooks'
import { useTitle } from '../PublicLayout'

const VALUES = [
  ['Transparent', 'Itemised quotations and honest advice — including when UPVC or Polywood isn’t the right choice.'],
  ['Practical', 'Designs planned around cooking habits, storage needs and Tamil Nadu weather.'],
  ['Personal', 'The owner stays involved from consultation to handover.'],
]

export default function AboutPage() {
  useTitle('About')
  const { settings: s, waUrl, instagram } = useContact()
  const { data } = useHome()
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
          <div>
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
            <table className="spec" style={{ marginTop: 30 }}>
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
                  <td>UPVC works · Polywood works</td>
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
          <span className="eyebrow">What we value</span>
          <h2 className="rv-up" style={{ margin: '16px 0 50px', maxWidth: '16ch' }}>
            How We Work <em>With You.</em>
          </h2>
          <div className="grid3">
            {VALUES.map(([t, d]) => (
              <div className="box rv-up" key={t}>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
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
              before-and-afters and honest UPVC vs Polywood demos.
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

      {data?.materials?.length > 0 && (
        <section className="dark">
          <div className="wrap why">
            <div>
              <span className="eyebrow">Our materials</span>
              <h2 className="rv-up" style={{ margin: '16px 0 22px' }}>
                <Accent text="Honest advice on *every* material." />
              </h2>
              <p className="lead">We compare UPVC and Polywood openly with plywood and aluminium, so you can decide with confidence.</p>
            </div>
            <MaterialCompare materials={data.materials} />
          </div>
        </section>
      )}
      <div style={{ height: 'clamp(72px,10vw,140px)' }} />
      <CtaBlock />
    </>
  )
}
