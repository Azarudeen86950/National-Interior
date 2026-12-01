import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { formatDate } from '@/shared/format'

import { useProject, useProjects } from '../api'
import { BeforeAfter, Lightbox } from '../components/sections'
import { BannerPhoto, CheckList, CtaBlock, Media, PageHero, Skeleton } from '../components/ui'
import { useTitle } from '../PublicLayout'
import NotFoundPage from './NotFoundPage'

export default function ProjectDetailPage() {
  const { slug } = useParams()
  const { data: p, isLoading, isError } = useProject(slug)
  const { data: all = [] } = useProjects()
  const [lb, setLb] = useState(null)
  useTitle(p?.seo_title || p?.title, {
    description: p?.seo_description || p?.summary,
    image: p?.cover_image || p?.images?.[0]?.image,
    type: 'article',
    noindex: isError,
  })

  if (isError) return <NotFoundPage />
  if (isLoading || !p)
    return (
      <div className="wrap" style={{ paddingTop: 170 }}>
        <Skeleton h={80} style={{ maxWidth: 600 }} />
        <Skeleton h={420} style={{ marginTop: 40 }} />
      </div>
    )

  const idx = all.findIndex((x) => x.slug === p.slug)
  const next = all.length > 1 ? all[(idx + 1) % all.length] : null
  const gallery = [
    { image: p.cover_image, art: p.art, art_options: p.art_options, caption: p.title },
    ...p.images.map((im) => ({ image: im.image, caption: im.caption || p.title })),
  ]
  const facts = [
    ['Category', p.category_label],
    ['Material', p.business_line_label],
    ['Location', p.location || 'Tamil Nadu'],
    p.property_type && ['Property', p.property_type],
    p.completed_on && ['Completed', formatDate(p.completed_on, { month: 'long', year: 'numeric' })],
  ].filter(Boolean)

  return (
    <>
      <PageHero crumbs={[['Projects', '/projects'], [p.category_label]]} title={p.title} lead={p.summary}>
        <div style={{ display: 'flex', gap: 34, marginTop: 30, flexWrap: 'wrap', fontSize: '.9rem' }} className="rv-up">
          {facts.map(([k, v]) => (
            <div key={k}>
              <small className="muted">{k}</small>
              <br />
              <b>{v}</b>
            </div>
          ))}
        </div>
      </PageHero>

      <section className="flush">
        <div className="wrap">
          <div className="banner rv-clip" style={{ cursor: 'zoom-in' }} onClick={() => setLb(0)}>
            <BannerPhoto image={p.cover_image} art={p.art} options={p.art_options} alt={p.title} />
          </div>
        </div>
      </section>

      <section>
        <div className="wrap grid2">
          <div>
            <span className="eyebrow">The brief</span>
            <h2 className="rv-up" style={{ margin: '16px 0 20px' }}>
              What the family <em>needed.</em>
            </h2>
            {p.brief && <p className="lead">{p.brief}</p>}
            {p.solution && (
              <>
                <h3 style={{ margin: '34px 0 12px' }}>What we built</h3>
                <p className="lead">{p.solution}</p>
              </>
            )}
            {p.highlights.length > 0 && (
              <div style={{ marginTop: 26 }}>
                <CheckList items={p.highlights} />
              </div>
            )}
          </div>
          <BeforeAfter before={p.before_image} after={p.after_image || p.cover_image} afterArt={p.art} afterOptions={p.art_options} />
        </div>
      </section>

      <section className="flush">
        <div className="wrap">
          {p.images.length > 0 && (
            <>
              <div className="head">
                <div>
                  <span className="eyebrow">Gallery</span>
                  <h2 className="rv-up" style={{ marginTop: 16 }}>
                    Every <em>angle.</em>
                  </h2>
                </div>
                <span className="ph-note">Tap any photo to enlarge</span>
              </div>
              <div className={`grid3 gallery-grid gn${p.images.length}`}>
                {p.images.map((im, i) => (
                  <div key={im.id} className="ex-stage rv-up" style={{ cursor: 'zoom-in' }} onClick={() => setLb(i + 1)}>
                    <Media image={im.image} alt={im.caption} />
                  </div>
                ))}
              </div>
            </>
          )}
          {p.service_slug && (
            <Link to={`/services/${p.service_slug}`} className="link" style={{ display: 'inline-block', marginTop: 40 }}>
              More about this service →
            </Link>
          )}
          {next && (
            <Link to={`/projects/${next.slug}`} className="box next-card">
              <div>
                <small className="muted">Next project</small>
                <h3>{next.title}</h3>
              </div>
              <span className="go" aria-hidden="true">
                <ArrowRight size={22} />
              </span>
            </Link>
          )}
        </div>
      </section>
      <div style={{ height: 'clamp(72px,10vw,140px)' }} />
      <CtaBlock title="Want a result like this?" />
      <Lightbox items={gallery} index={lb} onClose={() => setLb(null)} onIndex={setLb} />
    </>
  )
}
