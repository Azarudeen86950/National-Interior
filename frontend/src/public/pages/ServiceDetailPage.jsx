import { ArrowRight, Check } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { pad2, splitPair } from '@/shared/format'

import { useFaqs, useProjects, useService } from '../api'
import { KitchenPlanner, WardrobeHotspots } from '../components/explorers'
import { EnquiryForm } from '../components/forms'
import { Lightbox, ProjectGrid } from '../components/sections'
import { CheckList, Media, PageHero, Skeleton } from '../components/ui'
import { useContact } from '../hooks'
import { useTitle } from '../PublicLayout'
import NotFoundPage from './NotFoundPage'

function Options({ items, title, eyebrow }) {
  if (!items.length) return null
  return (
    <section className="flush">
      <div className="wrap">
        <span className="eyebrow">{eyebrow}</span>
        <h2 className="rv-up" style={{ margin: '16px 0 40px' }}>
          {title}
        </h2>
        <div className={`grid3 opt-grid n${items.length}`}>
          {items.map((o, i) => {
            const [t, d] = splitPair(o)
            return (
              <div className="box hov opt-card rv-up" key={o}>
                <span className="num">{pad2(i + 1)}</span>
                <h3>{t}</h3>
                {d && <p>{d}</p>}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export default function ServiceDetailPage() {
  const { slug } = useParams()
  const { data: s, isLoading, isError } = useService(slug)
  const { data: projects = [] } = useProjects()
  const { data: faqs = [] } = useFaqs(s ? { topic: s.business_line } : undefined)
  const { waUrl, name } = useContact()
  const [lb, setLb] = useState(null)
  useTitle(s?.seo_title || s?.title, {
    description: s?.seo_description || s?.short_description,
    image: s?.cover_image || s?.images?.[0]?.image,
    noindex: isError,
  })

  if (isError) return <NotFoundPage />
  if (isLoading || !s)
    return (
      <div className="wrap" style={{ paddingTop: 170 }}>
        <Skeleton h={80} style={{ maxWidth: 600 }} />
        <Skeleton h={420} style={{ marginTop: 40 }} />
      </div>
    )

  const related = projects.filter((p) => p.service_slug === s.slug || p.category === s.category).slice(0, 5)
  const gallery = [{ image: s.cover_image, art: s.art, caption: s.title }, ...s.images.map((im) => ({ image: im.image, caption: im.caption || s.title }))]
  const line = s.business_line === 'PLYWOOD' ? 'Plywood' : 'UPVC'
  const wa = waUrl(`Hi ${name}, I'm interested in ${s.title}.`)
  const [title, ...rest] = s.title.split(' ')

  return (
    <>
      <PageHero crumbs={[['Services', '/services'], [s.title]]} title={`${title} *${rest.join(' ')}.*`} lead={s.short_description}>
        <div className="row-btns" style={{ marginTop: 30 }}>
          <a href="#enquire" className="btn btn-p">
            Plan my {s.category_label.toLowerCase().replace(/s$/, '')} <ArrowRight size={16} className="ar" />
          </a>
          {wa && (
            <a className="btn btn-wa" href={wa} target="_blank" rel="noopener noreferrer">
              WhatsApp us
            </a>
          )}
          <span className="tag" style={{ alignSelf: 'center' }}>
            {line} works
          </span>
        </div>
      </PageHero>

      <section className="flush">
        <div className="wrap">
          <div className="banner rv-clip" style={{ cursor: 'zoom-in' }} onClick={() => setLb(0)}>
            <Media image={s.cover_image} art={s.art} options={s.category === 'KITCHEN' ? { layout: 'L' } : undefined} alt={s.title} parallax />
          </div>
        </div>
      </section>

      <section>
        <div className="wrap grid2">
          <div>
            <span className="eyebrow">Overview</span>
            <h2 className="rv-up" style={{ margin: '16px 0 20px' }}>
              Why {line} for this?
            </h2>
            <p className="lead rv-up">{s.description}</p>
          </div>
          <div>
            {s.highlights.length > 0 && <CheckList items={s.highlights} />}
            {s.specs.length > 0 && (
              <table className="spec" style={{ marginTop: 30 }}>
                <tbody>
                  {s.specs.map((row) => {
                    const [k, v] = splitPair(row)
                    return (
                      <tr key={row}>
                        <td>{k}</td>
                        <td>{v || '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </section>

      {s.category === 'KITCHEN' && (
        <section className="flush">
          <div className="wrap">
            <div className="head">
              <div>
                <span className="eyebrow">Kitchen planner</span>
                <h2 className="rv-up" style={{ marginTop: 16 }}>
                  Pick a layout, <em>then a finish.</em>
                </h2>
              </div>
              <p className="lead rv-up" style={{ maxWidth: '42ch' }}>
                See how your space could look before the site visit — we&apos;ll refine it with real samples.
              </p>
            </div>
            <KitchenPlanner options={s.options} />
            <p className="ph-note" style={{ marginTop: 14 }}>
              Illustrative layouts and finishes. See the actual shade card at your consultation.
            </p>
          </div>
        </section>
      )}

      {s.category === 'WARDROBE' && (
        <>
          <section className="flush">
            <div className="wrap">
              <span className="eyebrow">Tap the hotspots</span>
              <h2 style={{ margin: '16px 0 40px' }}>Inside a {name} wardrobe.</h2>
              <WardrobeHotspots image={s.images[0]?.image} />
            </div>
          </section>
          <div style={{ height: 'clamp(72px,10vw,140px)' }} />
          <Options items={s.options} eyebrow="Wardrobe types" title="Choose by how the room is used." />
        </>
      )}

      {s.category !== 'KITCHEN' && s.category !== 'WARDROBE' && (
        <Options items={s.options} eyebrow={s.category === 'WINDOWS' ? 'Window & door types' : 'What we make'} title={s.category === 'WINDOWS' ? 'Choose by how the room is used.' : 'Options for your home.'} />
      )}

      {s.features.length > 0 && (
        <section className="dark" style={{ marginTop: s.category === 'KITCHEN' ? 0 : 'clamp(72px,10vw,140px)' }}>
          <div className="wrap grid2">
            <div>
              <span className="eyebrow">Storage details</span>
              <h2 style={{ marginTop: 16 }}>
                Storage that <em>works hard.</em>
              </h2>
            </div>
            <div className="feat-grid stagger">
              {s.features.map((t) => (
                <div className="feat rv-up" key={t}>
                  <span className="ck">
                    <Check size={15} strokeWidth={2.2} />
                  </span>
                  <b>{t}</b>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {s.images.length > 0 && (
        <section>
          <div className="wrap">
            <div className="head">
              <div>
                <span className="eyebrow">Gallery</span>
                <h2 className="rv-up" style={{ marginTop: 16 }}>
                  Up <em>close.</em>
                </h2>
              </div>
              <span className="ph-note">Tap any photo to enlarge</span>
            </div>
            <div className={`grid3 gallery-grid gn${s.images.length}`}>
              {s.images.map((im, i) => (
                <div key={im.id} className="ex-stage rv-up" style={{ cursor: 'zoom-in' }} onClick={() => setLb(i + 1)}>
                  <Media image={im.image} alt={im.caption} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section>
          <div className="wrap">
            <div className="head">
              <div>
                <span className="eyebrow">Projects</span>
                <h2>Recent {s.category_label.toLowerCase()}.</h2>
              </div>
              <Link to="/projects" className="btn btn-o">
                All projects <ArrowRight size={16} className="ar" />
              </Link>
            </div>
            <ProjectGrid projects={related} />
          </div>
        </section>
      )}

      <section id="enquire" style={{ scrollMarginTop: 60 }} className={related.length ? 'flush' : ''}>
        <div className="wrap grid2">
          <div>
            <span className="eyebrow">Get a quote</span>
            <h2 style={{ margin: '16px 0 20px' }}>
              Let&apos;s plan your <em>{s.category_label.toLowerCase()}.</em>
            </h2>
            <p className="lead">Share a few details and we&apos;ll call you to fix a free consultation and site visit.</p>
            {faqs.length > 0 && (
              <div className="faq" style={{ marginTop: 30 }}>
                {faqs.slice(0, 4).map((f) => (
                  <details key={f.id}>
                    <summary>{f.question}</summary>
                    <p>{f.answer}</p>
                  </details>
                ))}
              </div>
            )}
          </div>
          <div className="box pad-l">
            <EnquiryForm defaultService={s.slug} />
          </div>
        </div>
      </section>
      <div style={{ height: 'clamp(72px,10vw,140px)' }} />
      <Lightbox items={gallery} index={lb} onClose={() => setLb(null)} onIndex={setLb} />
    </>
  )
}
