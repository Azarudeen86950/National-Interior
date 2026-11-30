/**
 * Shared page sections. Each topic has one home page that shows it in full:
 *   Services → UPVC & Plywood (materials), Our Process
 *   Projects → Customer reviews, Instagram
 * Other pages only tease a topic and link to its home.
 */
import { ArrowRight, Camera, MessageSquareQuote } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { cx } from '@/shared/format'

import { useFaqs, useMaterials, useProcess, useReels, useTestimonials } from '../api'
import { useContact } from '../hooks'
import { InstaGrid, MaterialCompare, ProcessSteps, Reviews } from './sections'
import { Accent, Media, Skeleton } from './ui'

/* ---------- sticky in-page section bar with scroll-spy ---------- */
export function SubNav({ items }) {
  const [active, setActive] = useState(items[0]?.[0])
  useEffect(() => {
    const on = () => {
      let cur = items[0][0]
      items.forEach(([id]) => {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top < innerHeight * 0.35) cur = id
      })
      setActive(cur)
    }
    on()
    addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [items])
  return (
    <nav className="subnav" aria-label="On this page">
      <div className="wrap">
        {items.map(([id, label]) => (
          <Link key={id} to={`#${id}`} className={cx(active === id && 'on')}>
            {label}
          </Link>
        ))}
      </div>
    </nav>
  )
}

function FaqList({ faqs, openFirst = false }) {
  return (
    <div className="faq">
      {faqs.map((f, i) => (
        <details key={f.id} open={openFirst && i === 0}>
          <summary>{f.question}</summary>
          <p>{f.answer}</p>
        </details>
      ))}
    </div>
  )
}

/* ================= Services → UPVC & Plywood ================= */
export function MaterialsSection() {
  const { data: materials = [], isLoading } = useMaterials()
  const { data: faqs = [] } = useFaqs()
  const { settings } = useContact()
  const ours = materials.filter((m) => m.is_ours)
  const faqList = faqs.filter((f) => f.topic !== 'PROCESS')

  return (
    <div id="materials" className="anchor">
      <section className="sand">
        <div className="wrap">
          <div className="head">
            <div>
              <span className="eyebrow">UPVC & Plywood</span>
              <h2 className="rv-up">
                <Accent text={settings?.materials_title || 'A Smarter Approach to *Everyday* Interiors.'} />
              </h2>
            </div>
            <p className="lead rv-up">
              {settings?.materials_intro || 'What UPVC and Plywood are, where each one shines, where it doesn’t, and how they compare with aluminium.'}
            </p>
          </div>
          {isLoading ? (
            <Skeleton h={420} />
          ) : (
            <div className="mat-grid">
              {ours.map((m, i) => (
                <article className="mat rv-up" key={m.id}>
                  <div className="im">
                    <Media art={i % 2 ? 'wardrobe' : 'material'} />
                    <span className="num">0{i + 1}</span>
                  </div>
                  <div className="tx">
                    <h3>
                      What is <em>{m.name}?</em>
                    </h3>
                    <p className="muted">{m.tagline}</p>
                    <div className="pros">
                      <div>
                        <b className="ok-t">Advantages</b>
                        <ul>
                          {m.advantages.map((a) => (
                            <li key={a}>{a}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <b className="lim-t">Limitations</b>
                        <ul>
                          {m.limitations.map((a) => (
                            <li key={a}>{a}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {materials.length > 0 && (
        <section className="dark">
          <div className="wrap why">
            <div>
              <span className="eyebrow">Side by side</span>
              <h2 className="rv-up" style={{ margin: '16px 0 22px' }}>
                An <em>honest</em> comparison.
              </h2>
              <p className="lead">
                We work in UPVC and Plywood because they suit Tamil Nadu homes — but we&apos;ll tell you when another material makes more sense.
              </p>
              <div className="points">
                <div>
                  <b>01</b>
                  <span>UPVC for sink and wet zones — it doesn&apos;t absorb water</span>
                </div>
                <div>
                  <b>02</b>
                  <span>Termite-treated, edge-sealed plywood for dry areas</span>
                </div>
                <div>
                  <b>03</b>
                  <span>Wipe-clean, low-maintenance surfaces</span>
                </div>
              </div>
            </div>
            <MaterialCompare materials={materials} />
          </div>
        </section>
      )}

      {faqList.length > 0 && (
        <section>
          <div className="wrap grid2">
            <div>
              <span className="eyebrow">Material FAQs</span>
              <h2 style={{ marginTop: 16 }}>
                Common <em>questions.</em>
              </h2>
              <p className="lead" style={{ marginTop: 18 }}>
                Still unsure which material suits your kitchen or wardrobe? We&apos;ll recommend room by room at a free consultation.
              </p>
              <Link to="/contact" className="btn btn-p" style={{ marginTop: 26 }}>
                Ask us directly <ArrowRight size={16} className="ar" />
              </Link>
            </div>
            <FaqList faqs={faqList} openFirst />
          </div>
        </section>
      )}
    </div>
  )
}

/* ================= Services → Our Process ================= */
export function ProcessSection() {
  const { data: steps = [], isLoading } = useProcess()
  const { data: faqs = [] } = useFaqs({ topic: 'PROCESS' })
  const { settings } = useContact()
  return (
    <div id="process" className="anchor">
      <section className="sand">
        <div className="wrap proc">
          <div className="sticky">
            <span className="eyebrow">Our process</span>
            <h2 className="rv-up" style={{ margin: '16px 0 22px' }}>
              <Accent text={settings?.process_title || 'Six Clear Steps, *No Surprises.*'} />
            </h2>
            <p className="lead">{settings?.process_intro || 'Here is exactly what happens from your first message to the day we hand over your home.'}</p>
            <div className="ex-stage rv-clip" style={{ aspectRatio: '4/3', marginTop: 30 }}>
              <Media art="kitchen" options={{ layout: 'Straight' }} />
            </div>
          </div>
          {isLoading ? <Skeleton h={600} /> : <ProcessSteps steps={steps} detail />}
        </div>
      </section>
      {faqs.length > 0 && (
        <section>
          <div className="wrap grid2">
            <div>
              <span className="eyebrow">Process FAQs</span>
              <h2 style={{ margin: '16px 0 20px' }}>
                Before you <em>begin.</em>
              </h2>
              <p className="lead">Timelines, site visits and what we need from you — answered before you book.</p>
            </div>
            <FaqList faqs={faqs} />
          </div>
        </section>
      )}
    </div>
  )
}

/* ================= Projects → Reviews, Instagram ================= */
function ReviewsInvite({ instagram }) {
  return (
    <section>
      <div className="wrap">
        <div className="head">
          <div>
            <span className="eyebrow">Customer reviews</span>
            <h2 className="rv-up">
              Words From the Homes <em>We&apos;ve Built.</em>
            </h2>
          </div>
        </div>
        <div className="grid3">
          <div className="rv-card rv-up">
            <MessageSquareQuote size={28} />
            <h3>Reviews are on their way</h3>
            <p>We&apos;re collecting written reviews from recently completed homes, shared with each family&apos;s permission.</p>
          </div>
          <a className="rv-card rv-up" href={instagram} target="_blank" rel="noopener noreferrer">
            <Camera size={28} />
            <h3>Watch real walkthroughs</h3>
            <p>See finished kitchens and wardrobes, with Azar on camera, on our Instagram.</p>
            <span className="link">Open Instagram →</span>
          </a>
          <Link className="rv-card dark-card rv-up" to="/contact">
            <ArrowRight size={28} />
            <h3>Be our next happy home</h3>
            <p>Book a free consultation and site visit anywhere in Tamil Nadu.</p>
            <span className="link">Get a free consultation →</span>
          </Link>
        </div>
      </div>
    </section>
  )
}

/** Proof after the project gallery: customer reviews (or an invitation while there are none) and Instagram. */
export function ProjectsProof() {
  const { data: reviews = [] } = useTestimonials()
  const { data: reels = [] } = useReels()
  const { settings: s, instagram } = useContact()
  return (
    <>
      <div id="reviews" className="anchor">
        {reviews.length ? <Reviews items={reviews} /> : <ReviewsInvite instagram={instagram} />}
      </div>
      <div id="instagram" className="anchor">
        <InstaGrid reels={reels} handle={s?.instagram_handle} url={instagram} />
      </div>
    </>
  )
}
