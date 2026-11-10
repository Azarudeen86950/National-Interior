/**
 * Sections that used to be their own pages and now live inside Services and Projects:
 *   Services → UPVC & Polywood (materials), Our Process
 *   Projects → Journal (articles), Customer reviews, Instagram
 */
import { ArrowRight, Camera, MessageSquareQuote } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { cx } from '@/shared/format'

import { useFaqs, useMaterials, usePosts, useProcess, useReels, useTestimonials } from '../api'
import { useContact } from '../hooks'
import { Assistant } from './forms'
import { InstaGrid, MaterialCompare, ProcessSteps, Reviews } from './sections'
import { Media, Skeleton } from './ui'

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

/* ================= Services → UPVC & Polywood ================= */
export function MaterialsSection() {
  const { data: materials = [], isLoading } = useMaterials()
  const { data: faqs = [] } = useFaqs()
  const ours = materials.filter((m) => m.is_ours)
  const faqList = faqs.filter((f) => f.topic !== 'PROCESS')

  return (
    <div id="materials" className="anchor">
      <section className="sand">
        <div className="wrap">
          <div className="head">
            <div>
              <span className="eyebrow">UPVC & Polywood</span>
              <h2 className="rv-up">
                A Smarter Approach to <em>Everyday</em> Interiors.
              </h2>
            </div>
            <p className="lead rv-up">
              What UPVC and Polywood are, where each one shines, where it doesn&apos;t, and how they compare with plywood and aluminium.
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
                We work in UPVC and Polywood because they suit Tamil Nadu homes — but we&apos;ll tell you when another material makes more sense.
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
  return (
    <div id="process" className="anchor">
      <section className="sand">
        <div className="wrap proc">
          <div className="sticky">
            <span className="eyebrow">Our process</span>
            <h2 className="rv-up" style={{ margin: '16px 0 22px' }}>
              {steps.length === 6 ? 'Six' : steps.length || 'Six'} Clear Steps, <em>No Surprises.</em>
            </h2>
            <p className="lead">Here is exactly what happens from your first message to the day we hand over your home.</p>
            <div className="ex-stage rv-clip" style={{ aspectRatio: '4/3', marginTop: 30 }}>
              <Media art="kitchen" options={{ layout: 'Straight' }} />
            </div>
          </div>
          {isLoading ? <Skeleton h={600} /> : <ProcessSteps steps={steps} detail />}
        </div>
      </section>
      <section>
        <div className="wrap grid2">
          <div>
            <span className="eyebrow">Start step one</span>
            <h2 style={{ margin: '16px 0 20px' }}>
              Tell us what you need in <em>four taps.</em>
            </h2>
            <p className="lead">We&apos;ll call you back to fix a convenient time for the consultation and site visit.</p>
            {faqs.length > 0 && (
              <div style={{ marginTop: 30 }}>
                <FaqList faqs={faqs} />
              </div>
            )}
          </div>
          <Assistant />
        </div>
      </section>
    </div>
  )
}

/* ================= Projects → Journal, Reviews, Instagram ================= */
export function PostCard({ p }) {
  return (
    <Link to={`/journal/${p.slug}`} className="post rv-up">
      <div className="im">
        <Media image={p.cover_image} art={p.art} options={p.art_options} alt={p.title} />
      </div>
      <small>
        {p.category} · {p.read_minutes} min read
      </small>
      <h3>{p.title}</h3>
      <p>{p.excerpt}</p>
      <span className="link" style={{ display: 'inline-block', marginTop: 14 }}>
        Read article →
      </span>
    </Link>
  )
}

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

export function JournalSection() {
  const { data: posts = [], isLoading } = usePosts()
  const { data: reviews = [] } = useTestimonials()
  const { data: reels = [] } = useReels()
  const { settings: s, instagram } = useContact()
  const [lead, ...rest] = posts

  return (
    <div id="journal" className="anchor">
      <section className="sand">
        <div className="wrap">
          <div className="head">
            <div>
              <span className="eyebrow">Journal</span>
              <h2 className="rv-up">
                Notes on <em>Better Homes.</em>
              </h2>
            </div>
            <p className="lead rv-up">Practical guides on UPVC, Polywood, kitchens, wardrobes and home planning — written from real site experience.</p>
          </div>
          {isLoading ? (
            <Skeleton h={400} />
          ) : !posts.length ? (
            <div className="empty-note">New articles are on the way.</div>
          ) : (
            <>
              <Link to={`/journal/${lead.slug}`} className="feature-post rv-up">
                <div className="im">
                  <Media image={lead.cover_image} art={lead.art} options={lead.art_options} alt={lead.title} />
                </div>
                <div className="tx">
                  <small>
                    Featured · {lead.category} · {lead.read_minutes} min read
                  </small>
                  <h3>{lead.title}</h3>
                  <p>{lead.excerpt}</p>
                  <span className="btn btn-p" style={{ marginTop: 24 }}>
                    Read the article <ArrowRight size={16} className="ar" />
                  </span>
                </div>
              </Link>
              {rest.length > 0 && (
                <div className="grid3" style={{ marginTop: 40 }}>
                  {rest.map((p) => (
                    <PostCard key={p.slug} p={p} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <div id="reviews" className="anchor">
        {reviews.length ? <Reviews items={reviews} /> : <ReviewsInvite instagram={instagram} />}
      </div>

      <div id="instagram" className="anchor">
        <InstaGrid reels={reels} handle={s?.instagram_handle} url={instagram} />
      </div>
    </div>
  )
}
