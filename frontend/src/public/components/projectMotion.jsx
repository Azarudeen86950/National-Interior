/**
 * Motion pieces for the Projects page: the expanding "signature work" showcase, the scroll-reactive
 * category ribbon and the filter bar with a sliding highlight. All of them settle into a still,
 * fully usable layout when the visitor prefers reduced motion.
 */
import { Pause, Play } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { cx, pad2 } from '@/shared/format'

import { PROJECT_FILTERS } from '../api'
import { Media } from './ui'

const STEP_MS = 6000
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

function useMedia(query) {
  const [on, setOn] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(query).matches)
  useEffect(() => {
    const m = matchMedia(query)
    const fn = () => setOn(m.matches)
    m.addEventListener('change', fn)
    return () => m.removeEventListener('change', fn)
  }, [query])
  return on
}

function useInView(ref, threshold = 0.35) {
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold })
    io.observe(el)
    return () => io.disconnect()
  }, [ref, threshold])
  return seen
}

/* ---------------- Signature work: expanding panels ---------------- */
export function ProjectShowcase({ projects }) {
  const items = projects.slice(0, 6)
  const ref = useRef(null)
  const rail = useRef(null)
  const wide = useMedia('(min-width: 901px)')
  const visible = useInView(ref)
  const [active, setActive] = useState(0)
  const [hold, setHold] = useState(false) // pointer or focus inside
  const [stopped, setStopped] = useState(() => reduced())
  const playing = wide && visible && !hold && !stopped && items.length > 1

  useEffect(() => {
    if (!playing) return undefined
    const t = setTimeout(() => setActive((a) => (a + 1) % items.length), STEP_MS)
    return () => clearTimeout(t)
  }, [playing, active, items.length])

  // Phones: the swipe position decides which card is "on".
  useEffect(() => {
    const el = rail.current
    if (wide || !el) return undefined
    const onScroll = () => {
      const w = el.firstElementChild?.getBoundingClientRect().width || 1
      setActive(Math.min(items.length - 1, Math.max(0, Math.round(el.scrollLeft / (w + 14)))))
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [wide, items.length])

  const goTo = (i) => {
    setActive(i)
    if (!wide) rail.current?.children[i]?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', inline: 'center', block: 'nearest' })
  }

  if (!items.length) return null
  return (
    <div
      className={cx('psc-wrap', playing && 'playing')}
      ref={ref}
      onPointerEnter={() => wide && setHold(true)}
      onPointerLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHold(false)}
    >
      <div className="psc" ref={rail}>
        {items.map((p, i) => {
          const on = i === active
          return (
            <article
              key={p.slug}
              className={cx('psc-panel', on && 'on')}
              style={{ '--i': i }}
              onPointerEnter={() => wide && setActive(i)}
              onClick={() => (wide ? setActive(i) : goTo(i))}
            >
              <div className="psc-media">
                <Media image={p.cover_image} art={p.art} options={p.art_options} alt="" />
              </div>
              <span className="psc-num">{pad2(i + 1)}</span>
              <span className="psc-vert" aria-hidden="true">
                {p.title}
              </span>
              <div className="psc-body">
                <span className="psc-cat">{p.category_label}</span>
                <h3>
                  <span>{p.title}</span>
                </h3>
                <p>{p.summary}</p>
              </div>
              {!on && wide && (
                <button type="button" className="psc-hit" aria-label={`Show ${p.title}`} onClick={(e) => (e.stopPropagation(), setActive(i))} />
              )}
              {on && <i className="psc-prog" key={`${active}-${playing}`} style={{ animationDuration: `${STEP_MS}ms` }} aria-hidden="true" />}
            </article>
          )
        })}
      </div>
      <div className="psc-ctrl">
        <div className="psc-dots" role="tablist" aria-label="Projects">
          {items.map((p, i) => (
            <button key={p.slug} type="button" role="tab" aria-selected={i === active} aria-label={p.title} className={cx(i === active && 'on')} onClick={() => goTo(i)} />
          ))}
        </div>
        <span className="psc-count">
          <b>{pad2(active + 1)}</b> / {pad2(items.length)}
        </span>
        {wide && items.length > 1 && (
          <button type="button" className="psc-play" onClick={() => setStopped((s) => !s)} aria-label={stopped ? 'Play slideshow' : 'Pause slideshow'}>
            {stopped ? <Play size={15} /> : <Pause size={15} />}
          </button>
        )}
      </div>
    </div>
  )
}

/* ---------------- Ribbon: drifts on its own, speeds up and turns with the page scroll ---------------- */
export function CategoryRibbon({ items }) {
  const track = useRef(null)
  useEffect(() => {
    const el = track.current
    if (!el || reduced()) return undefined
    let x = 0
    let dir = -1
    let boost = 0
    let lastY = scrollY
    let last = performance.now()
    let raf = 0
    const tick = (now) => {
      const dt = Math.min(64, now - last) / 1000
      last = now
      const dy = scrollY - lastY
      lastY = scrollY
      if (dy) {
        dir = dy > 0 ? -1 : 1
        boost = Math.min(900, boost + Math.abs(dy) * 6)
      }
      boost *= 0.92
      const half = el.scrollWidth / 2 || 1
      x = (x + dir * (40 + boost) * dt) % half
      if (x > 0) x -= half
      el.style.transform = `translate3d(${x}px,0,0) skewX(${(dir * Math.min(boost, 600)) / -120}deg)`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [items.length])
  if (!items.length) return null
  const row = [...items, ...items, ...items]
  return (
    <div className="ribbon" aria-hidden="true">
      <div className="ribbon-track" ref={track}>
        {[0, 1].map((copy) => (
          <div className="ribbon-set" key={copy}>
            {row.map((t, i) => (
              <span key={i} className={i % 2 ? 'o' : ''}>
                {t}
                <i>✦</i>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------------- Filters with a sliding highlight and live counts ---------------- */
export function MotionFilters({ value, onChange, projects }) {
  const counts = projects.reduce((m, p) => ((m[p.category] = (m[p.category] || 0) + 1), m), {})
  const opts = PROJECT_FILTERS.filter(([k]) => k === 'ALL' || counts[k])
  const box = useRef(null)
  const [pill, setPill] = useState(null)
  useLayoutEffect(() => {
    const place = () => {
      const el = box.current?.querySelector('button.on')
      if (el) setPill({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight })
    }
    place()
    addEventListener('resize', place)
    return () => removeEventListener('resize', place)
  }, [value, opts.length])
  return (
    <div className="mfilters" ref={box} role="tablist" aria-label="Filter projects">
      {pill && <span className="mfilters-pill" style={{ transform: `translate(${pill.x}px, ${pill.y}px)`, width: pill.w, height: pill.h }} />}
      {opts.map(([k, label]) => (
        <button
          key={k}
          type="button"
          role="tab"
          aria-selected={value === k}
          className={cx(value === k && 'on')}
          onClick={(e) => {
            onChange(k)
            e.currentTarget.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', inline: 'center', block: 'nearest' })
          }}
        >
          {label}
          <sup>{k === 'ALL' ? projects.length : counts[k]}</sup>
        </button>
      ))}
    </div>
  )
}
