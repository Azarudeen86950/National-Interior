/**
 * About → "What we value": heading that writes itself in, a typed intro, glass value cards and a
 * five-step journey line. Everything starts when the section scrolls into view (once).
 */
import { ArrowRight, CircleCheck, Droplet, Handshake, Layers, Leaf, MessageCircleMore, PenLine, Settings, ShieldCheck, Users } from 'lucide-react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

const LEAD = 'A simple, transparent and hassle-free journey to beautiful, long-lasting UPVC and Plywood interiors.'

const PILLS = [
  [ShieldCheck, 'Durable'],
  [Droplet, 'Water-resistant'],
  [Leaf, 'Low-maintenance'],
]

const VALUES = [
  [Handshake, 'Transparent', 'Clear, itemised quotations and honest advice — including when UPVC or Plywood isn’t the right choice.', '/services#materials'],
  [Layers, 'Practical', 'Designs planned around your daily habits, storage needs and Tamil Nadu weather.', '/services'],
  [Users, 'Personal', 'The owner stays involved from consultation to handover, so it’s exactly how you imagined.', '/contact'],
]

const STEPS = [
  [MessageCircleMore, 'Consult'],
  [PenLine, 'Design'],
  [Layers, 'Select Materials'],
  [Settings, 'Execute'],
  [CircleCheck, 'Handover'],
]

/** Adds `go` once the element is a third of the way into view. */
function useStart() {
  const ref = useRef(null)
  const [go, setGo] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setGo(true), io.disconnect()), { threshold: 0.25 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return [ref, go]
}

/** One heading line revealed left-to-right behind a glowing pen tip. */
function WriteLine({ children, delay, className }) {
  return (
    <span className={`apr-line ${className || ''}`} style={{ '--d': `${delay}s` }}>
      <span className="apr-ink">{children}</span>
      <span className="apr-nib" aria-hidden="true" />
    </span>
  )
}

/** Text typed out character by character (screen readers get the whole sentence at once). */
function Typed({ text, delay }) {
  let i = 0
  return (
    <p className="apr-lead" aria-label={text}>
      {text.split(' ').map((word, w) => (
        <Fragment key={w}>
          {w > 0 && ' '}
          <span className="apr-word" aria-hidden="true">
            {[...word].map((ch) => (
              <span key={i} style={{ '--i': i++, '--d': `${delay}s` }}>
                {ch}
              </span>
            ))}
          </span>
        </Fragment>
      ))}
      <span className="apr-caret" aria-hidden="true" style={{ '--d': `${delay}s`, '--n': i }} />
    </p>
  )
}

export function ApproachSection() {
  const [ref, go] = useStart()
  return (
    <section className={`dark apr ${go ? 'go' : ''}`} ref={ref} aria-labelledby="apr-h">
      <svg className="apr-waves" viewBox="0 0 600 300" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="aprWave" x1="0" x2="1" y1="1" y2="0">
            <stop offset="0" stopColor="#D8B48C" stopOpacity="0" />
            <stop offset=".55" stopColor="#D8B48C" stopOpacity=".7" />
            <stop offset="1" stopColor="#D8B48C" stopOpacity=".15" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <path
            key={n}
            pathLength="1"
            style={{ '--w': n }}
            d={`M0 ${290 - n * 3} C 160 ${300 - n * 6}, 260 ${150 + n * 10}, 380 ${120 + n * 6} S 540 ${20 + n * 8}, 600 ${8 + n * 5}`}
          />
        ))}
      </svg>

      <div className="wrap">
        <div className="apr-top">
          <div>
            <span className="eyebrow">What we value</span>
            <h2 id="apr-h" className="apr-h" aria-label="How We Work With You.">
              <WriteLine delay={0.1}>How We Work</WriteLine>
              <WriteLine delay={1.05} className="acc">
                <em>With You.</em>
                <svg className="apr-swash" viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden="true">
                  <path pathLength="1" d="M6 13 C 60 6, 120 6, 158 11" />
                  <path pathLength="1" d="M176 12 C 210 6, 252 6, 292 10" />
                </svg>
              </WriteLine>
            </h2>
          </div>
          <span className="apr-rule" aria-hidden="true" />
          <div>
            <Typed text={LEAD} delay={1.6} />
            <ul className="apr-pills">
              {PILLS.map(([Icon, label], i) => (
                <li key={label} style={{ '--k': i }}>
                  <Icon size={18} strokeWidth={1.6} />
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="apr-cards">
          {VALUES.map(([Icon, title, text, to], i) => (
            <article className="apr-card" key={title} style={{ '--k': i }}>
              <span className="apr-ic">
                <Icon size={30} strokeWidth={1.5} />
              </span>
              <span className="apr-div" aria-hidden="true" />
              <div className="apr-tx">
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
              <Link to={to} className="apr-go" aria-label={`${title}: learn more`}>
                <ArrowRight size={18} />
              </Link>
            </article>
          ))}
        </div>

        <ol className="apr-steps" aria-label="How a project runs">
          {STEPS.map(([Icon, label], i) => (
            <li key={label} style={{ '--k': i }}>
              <span className="apr-node">
                <Icon size={22} strokeWidth={1.6} />
              </span>
              <span className="apr-lbl">{label}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
