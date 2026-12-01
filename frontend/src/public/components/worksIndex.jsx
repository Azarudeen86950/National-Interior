/**
 * Services → "All Works" as an interactive index.
 *  - Mouse: big editorial rows; a photo preview trails the cursor (tilting with its speed) and wipes to
 *    the hovered work; the row slides, a gold line fills and its description opens.
 *  - Touch / narrow screens: full-photo cards that stack as you scroll.
 */
import { ArrowUpRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { cx, pad2 } from '@/shared/format'

import { Media } from './ui'

function useFinePointer() {
  const q = '(hover: hover) and (pointer: fine) and (min-width: 901px)'
  const [on, setOn] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(q).matches)
  useEffect(() => {
    const m = matchMedia(q)
    const fn = () => setOn(m.matches)
    m.addEventListener('change', fn)
    return () => m.removeEventListener('change', fn)
  }, [])
  return on
}

export function WorksIndex({ services }) {
  const fine = useFinePointer()
  return fine ? <WorksList services={services} /> : <WorksStack services={services} />
}

function WorksList({ services }) {
  const box = useRef(null)
  const preview = useRef(null)
  const [active, setActive] = useState(-1)
  const target = useRef({ x: 0, y: 0 })

  // The preview eases toward the cursor and leans into the direction it's moving.
  useEffect(() => {
    const el = preview.current
    if (!el) return undefined
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let x = 0
    let y = 0
    let raf = 0
    const tick = () => {
      const t = target.current
      const k = still ? 1 : 0.14
      const dx = (t.x - x) * k
      x += dx
      y += (t.y - y) * k
      const tilt = still ? 0 : Math.max(-12, Math.min(12, dx * 0.6))
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${tilt.toFixed(2)}deg)`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const move = (e) => {
    const r = box.current.getBoundingClientRect()
    // Trail to the right of the cursor, but never past the section's right edge (frame: 300px + 110px offset).
    target.current = { x: Math.min(e.clientX - r.left, r.width - 410), y: e.clientY - r.top }
  }

  return (
    <div className={cx('wx', active >= 0 && 'hovering')} ref={box} onPointerMove={move} onPointerLeave={() => setActive(-1)}>
      <div className="wx-preview" ref={preview} aria-hidden="true">
        <div className="wx-frame">
          {services.map((s, i) => (
            <div key={s.slug} className={cx('wx-shot', i === active && 'on', i < active && 'past')}>
              <Media image={s.cover_image} art={s.art} alt="" />
            </div>
          ))}
          <span className="wx-tagline">{active >= 0 ? services[active]?.category_label : ''}</span>
        </div>
      </div>

      <ol className="wx-list">
        {services.map((s, i) => (
          <li key={s.slug} className="wx-row rv-up" style={{ '--i': i }}>
            <Link to={`/services/${s.slug}`} onPointerEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(-1)}>
              <span className="wx-num">{pad2(i + 1)}</span>
              <span className="wx-main">
                <span className="wx-title">{s.title}</span>
                <span className="wx-desc">{s.short_description}</span>
              </span>
              <span className="wx-cat">{s.category_label}</span>
              <span className="wx-go">
                <ArrowUpRight size={22} strokeWidth={1.6} />
              </span>
              <i className="wx-fill" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ol>
    </div>
  )
}

function WorksStack({ services }) {
  const list = useRef(null)
  // As the next card slides over, the one underneath shrinks and dims a little (--p: 0 → 1).
  useEffect(() => {
    const el = list.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    let raf = 0
    const update = () => {
      raf = 0
      const cards = [...el.children]
      cards.forEach((c, i) => {
        const next = cards[i + 1]
        if (!next) return c.style.setProperty('--p', '0')
        const a = c.getBoundingClientRect()
        const b = next.getBoundingClientRect()
        const p = Math.max(0, Math.min(1, 1 - (b.top - a.top) / a.height))
        c.style.setProperty('--p', p.toFixed(3))
      })
    }
    const on = () => raf || (raf = requestAnimationFrame(update))
    update()
    addEventListener('scroll', on, { passive: true })
    addEventListener('resize', on)
    return () => {
      removeEventListener('scroll', on)
      removeEventListener('resize', on)
      cancelAnimationFrame(raf)
    }
  }, [services.length])
  return (
    <ol className="ws" ref={list}>
      {services.map((s, i) => (
        <li key={s.slug} className="ws-card" style={{ '--i': i }}>
          <Link to={`/services/${s.slug}`}>
            <div className="ws-media">
              <Media image={s.cover_image} art={s.art} alt="" />
            </div>
            <div className="ws-tx">
              <div className="ws-top">
                <span className="ws-num">{pad2(i + 1)}</span>
                <span className="ws-cat">{s.category_label}</span>
              </div>
              <h3>{s.title}</h3>
              <p>{s.short_description}</p>
              <span className="ws-go">
                Explore <ArrowUpRight size={16} />
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ol>
  )
}
