import { ArrowLeft, ArrowRight, Pause, Play, Star } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'

import { cx, pad2 } from '@/shared/format'

import { Media } from './ui'

/* ---------------- Hero film ---------------- */
const DURATION = 6500

export function HeroFilm({ slides, delay = 0 }) {
  const [cur, setCur] = useState(0)
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [t, setT] = useState(0)
  const n = slides.length

  useEffect(() => {
    if (!playing || n < 2) return undefined
    const id = setInterval(() => {
      setT((x) => {
        if (x + 50 >= DURATION) {
          setCur((c) => (c + 1) % n)
          return 0
        }
        return x + 50
      })
    }, 50)
    return () => clearInterval(id)
  }, [playing, n])

  const go = (i) => {
    setCur(i)
    setT(0)
  }

  if (!n) return null
  return (
    <>
      <div className="film" style={{ animationDelay: `${delay}s` }}>
        {slides.map((s, i) => (
          <div key={s.id ?? i} className={`shot ${i === cur ? 'on' : ''} ${playing ? '' : 'paused'}`}>
            <div className="kb">
              <Media image={s.image} art={s.art} options={s.art_options} alt={s.caption} eager={i === 0} />
            </div>
          </div>
        ))}
      </div>
      <div className="film-cap">
        {pad2(cur + 1)} — {slides[cur]?.caption}
      </div>
      <div className="film-ui">
        <div className="bars">
          {slides.map((s, i) => (
            <button key={s.id ?? i} className="bar" aria-label={`Show ${s.caption}`} onClick={() => go(i)}>
              <i style={{ width: i < cur ? '100%' : i === cur ? `${(t / DURATION) * 100}%` : 0 }} />
            </button>
          ))}
        </div>
        <button className="pp" aria-label={playing ? 'Pause film' : 'Play film'} onClick={() => setPlaying((p) => !p)}>
          {playing ? <Pause size={13} fill="#fff" /> : <Play size={13} fill="#fff" />}
        </button>
      </div>
    </>
  )
}

/* ---------------- Business line switch (sliding pill) ---------------- */
export function LineSwitch({ options, value, onChange }) {
  const ref = useRef(null)
  const [pill, setPill] = useState({ left: 5, width: 0 })
  useLayoutEffect(() => {
    const btn = ref.current?.querySelector('button.on')
    if (btn) setPill({ left: btn.offsetLeft, width: btn.offsetWidth })
  }, [value, options])
  return (
    <div className="lines" ref={ref} role="tablist">
      <span className="pill" style={{ width: pill.width, transform: `translateX(${pill.left}px)` }} />
      {options.map(([k, label]) => (
        <button key={k} role="tab" aria-selected={value === k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>
          {label}
        </button>
      ))}
    </div>
  )
}

/* ---------------- Services mosaic ---------------- */
export function ServiceCard({ s, i, tall }) {
  return (
    <Link to={`/services/${s.slug}`} className={`card rv-up ${tall ? 'tall' : ''}`}>
      <div className="bg">
        <Media image={s.cover_image} art={s.art} alt={s.title} />
      </div>
      <span className="num">{pad2(i + 1)}</span>
      <span className="chip">{s.category_label}</span>
      <div className="in">
        <h3>{s.title}</h3>
        <p>{s.short_description}</p>
        <span className="go">
          Explore <ArrowRight size={16} />
        </span>
      </div>
    </Link>
  )
}

export function ServicesMosaic({ services }) {
  if (!services.length) return null
  // Exactly four: a balanced 2×2 bento (wide/narrow, narrow/wide) instead of 3 + one full-width leftover.
  if (services.length === 4) {
    return (
      <div className="svc4" key={services.map((s) => s.slug).join()}>
        {services.map((s, i) => (
          <ServiceCard key={s.slug} s={s} i={i} />
        ))}
      </div>
    )
  }
  const [a, b, c, ...rest] = services
  return (
    <div key={services.map((s) => s.slug).join()}>
      <div className="svc">
        <ServiceCard s={a} i={0} tall={!!b} />
        {b && (
          <div className="col">
            <ServiceCard s={b} i={1} />
            {c && <ServiceCard s={c} i={2} />}
          </div>
        )}
      </div>
      {rest.length > 0 && (
        <div className="svc-more">
          {rest.map((s, k) => (
            <ServiceCard key={s.slug} s={s} i={k + 3} />
          ))}
        </div>
      )}
    </div>
  )
}

/* ---------------- Material comparison ---------------- */
export function MaterialCompare({ materials }) {
  const [k, setK] = useState(0)
  const m = materials[k]
  if (!m) return null
  return (
    <div>
      <div className="tabs" role="tablist">
        {materials.map((x, i) => (
          <button key={x.id} role="tab" aria-selected={i === k} className={i === k ? 'on' : ''} onClick={() => setK(i)}>
            {x.name}
            {x.is_ours && <small>ours</small>}
          </button>
        ))}
      </div>
      <div className="cmp" key={m.id}>
        {m.rows.map((r, i) => (
          <div className="row" key={r.label} style={{ animationDelay: `${i * 0.06}s` }}>
            <span>{r.label}</span>
            <div>
              {r.text}
              {r.score > 0 && (
                <div className="meter" aria-label={`${r.score} out of 5`}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <i key={n} className={n <= r.score ? 'f' : ''} style={{ animationDelay: `${i * 0.06 + n * 0.05}s` }} />
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      <p className="ph-note" style={{ marginTop: 16, color: '#9e9184' }}>
        General material guidance. Final specifications are confirmed in your quotation.
      </p>
    </div>
  )
}

/* ---------------- Projects grid ---------------- */
/** Tilts toward the mouse with a soft glare, and the "View" badge follows the cursor (mouse only). */
function tilt(e) {
  if (e.pointerType !== 'mouse') return
  const el = e.currentTarget
  const r = el.getBoundingClientRect()
  const x = (e.clientX - r.left) / r.width
  const y = (e.clientY - r.top) / r.height
  el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`)
  el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`)
  el.style.setProperty('--rx', `${((0.5 - y) * 7).toFixed(2)}deg`)
  el.style.setProperty('--ry', `${((x - 0.5) * 9).toFixed(2)}deg`)
}
function untilt(e) {
  e.currentTarget.style.setProperty('--rx', '0deg')
  e.currentTarget.style.setProperty('--ry', '0deg')
}

/** `link={false}` keeps the card on the page (Projects page): no project page, no "View" badge — just the motion. */
export function ProjectCard({ p, i, link = true }) {
  const nav = useNavigate()
  return (
    <article className={cx('pj rv-up', !link && 'still')} onClick={link ? () => nav(`/projects/${p.slug}`) : undefined}>
      <div className="im" onPointerMove={tilt} onPointerLeave={untilt}>
        <Media image={p.cover_image} art={p.art} options={p.art_options} alt={p.title} />
        {i != null && <span className="pj-n">{pad2(i + 1)}</span>}
        {link && <span className="view">VIEW</span>}
      </div>
      <div className="meta">
        <div>
          <h3>
            {link ? (
              <Link to={`/projects/${p.slug}`} onClick={(e) => e.stopPropagation()}>
                {p.title}
              </Link>
            ) : (
              p.title
            )}
          </h3>
          <small>
            {p.location || 'Tamil Nadu'}
          </small>
        </div>
        <span className="tag">{p.category_label}</span>
      </div>
    </article>
  )
}

const PROJECTS_PER_PAGE = 9

/** Project cards, nine to a page, with numbered pages underneath. */
export function ProjectGrid({ projects, empty = 'No projects in this category yet.', link = true }) {
  const [page, setPage] = useState(1)
  const top = useRef(null)
  if (!projects.length) return <div className="empty-note">{empty}</div>
  const pages = Math.ceil(projects.length / PROJECTS_PER_PAGE)
  const shown = projects.slice((page - 1) * PROJECTS_PER_PAGE, page * PROJECTS_PER_PAGE)
  const go = (p) => {
    setPage(p)
    const y = top.current.getBoundingClientRect().top + scrollY - 140
    scrollTo({ top: y, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  return (
    <>
      <div className="pgrid" ref={top} key={page}>
        {shown.map((p, i) => (
          <ProjectCard key={p.slug} p={p} i={(page - 1) * PROJECTS_PER_PAGE + i} link={link} />
        ))}
      </div>
      {pages > 1 && (
        <nav className="spager" aria-label="Project pages">
          <button type="button" disabled={page === 1} onClick={() => go(page - 1)} aria-label="Previous page">
            <ArrowLeft size={16} />
          </button>
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <button type="button" key={n} className={cx(n === page && 'on')} aria-current={n === page ? 'page' : undefined} onClick={() => go(n)}>
              {n}
            </button>
          ))}
          <button type="button" disabled={page === pages} onClick={() => go(page + 1)} aria-label="Next page">
            <ArrowRight size={16} />
          </button>
          <span className="spager-info">
            {(page - 1) * PROJECTS_PER_PAGE + 1}–{Math.min(page * PROJECTS_PER_PAGE, projects.length)} of {projects.length}
          </span>
        </nav>
      )}
    </>
  )
}

/* ---------------- Before / after ---------------- */
export function BeforeAfter({ before, after, beforeArt = 'before', afterArt = 'kitchen', afterOptions = { layout: 'L' } }) {
  const ref = useRef(null)
  const [pos, setPos] = useState(50)
  const drag = useRef(false)
  const set = useCallback((x) => {
    const r = ref.current.getBoundingClientRect()
    setPos(Math.max(0, Math.min(100, ((x - r.left) / r.width) * 100)))
  }, [])
  return (
    <div
      ref={ref}
      className="ba rv-clip"
      role="slider"
      tabIndex={0}
      aria-label="Before and after comparison"
      aria-valuenow={Math.round(pos)}
      aria-valuemin={0}
      aria-valuemax={100}
      onPointerDown={(e) => {
        drag.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
        set(e.clientX)
      }}
      onPointerMove={(e) => drag.current && set(e.clientX)}
      onPointerUp={() => (drag.current = false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') setPos((p) => Math.max(0, p - 5))
        if (e.key === 'ArrowRight') setPos((p) => Math.min(100, p + 5))
      }}
    >
      <div className="layer">
        <Media image={before} art={beforeArt} alt="Before" />
      </div>
      <div className="layer after" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}>
        <Media image={after} art={afterArt} options={afterOptions} alt="After" />
      </div>
      <span className="lb" style={{ left: 16 }}>
        BEFORE
      </span>
      <span className="lb" style={{ right: 16 }}>
        AFTER
      </span>
      <div className="handle" style={{ left: `${pos}%` }} />
    </div>
  )
}

/* ---------------- Process timeline with scroll progress ---------------- */
export function ProcessSteps({ steps, detail = false }) {
  const ref = useRef(null)
  const progRef = useRef(null)
  const [lit, setLit] = useState(-1)
  useEffect(() => {
    // The progress line is written straight to the DOM (no React render per scroll frame);
    // only the lit step, which changes a handful of times, goes through state.
    let raf = 0
    const update = () => {
      const el = ref.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const vh = innerHeight * 0.6
      const p = Math.max(0, Math.min(1, (vh - r.top) / r.height))
      if (progRef.current) progRef.current.style.transform = `scaleY(${p.toFixed(4)})`
      const items = [...el.querySelectorAll('.step')]
      setLit(items.reduce((acc, st, i) => (st.getBoundingClientRect().top < vh ? i : acc), -1))
    }
    const on = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(update)
    }
    update()
    addEventListener('scroll', on, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('scroll', on)
    }
  }, [steps.length])
  return (
    <div className="steps" ref={ref}>
      <div className="prog" ref={progRef} />
      {steps.map((s, i) => (
        <div className={`step ${i <= lit ? 'lit' : ''}`} key={s.id ?? i}>
          <div className="n">{pad2(i + 1)}</div>
          <h3 style={{ marginTop: 6 }}>{s.title}</h3>
          <p>{s.description}</p>
          {detail && s.tip && <p className="tip">→ {s.tip}</p>}
        </div>
      ))}
    </div>
  )
}

/* ---------------- Reviews carousel ---------------- */
export function Reviews({ items }) {
  const track = useRef(null)
  const [i, setI] = useState(0)
  const sx = useRef(null)
  const move = (d) => {
    const tr = track.current
    if (!tr?.children.length) return
    const w = tr.children[0].offsetWidth + 20
    const vis = Math.max(1, Math.floor(tr.parentElement.offsetWidth / w))
    setI((x) => Math.max(0, Math.min(items.length - vis, x + d)))
  }
  if (!items.length) return null
  const w = track.current?.children[0] ? track.current.children[0].offsetWidth + 20 : 0
  // Three or fewer fit side by side on desktop: show them as a grid (no arrows, nothing clipped).
  // Narrow screens keep the swipeable carousel.
  const fits = items.length <= 3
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
          <div className={cx('ctrl', fits && 'ctrl-narrow')}>
            <button aria-label="Previous review" onClick={() => move(-1)}>
              <ArrowLeft size={18} />
            </button>
            <button aria-label="Next review" onClick={() => move(1)}>
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
        <div className={cx('rev', fits && 'rev-fit')}>
          <div
            className="track"
            ref={track}
            style={{ transform: `translateX(${-i * w}px)` }}
            onTouchStart={(e) => (sx.current = e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (sx.current == null) return
              const dx = e.changedTouches[0].clientX - sx.current
              if (Math.abs(dx) > 40) move(dx < 0 ? 1 : -1)
              sx.current = null
            }}
          >
            {items.map((r) => (
              <div className="rv" key={r.id}>
                <span className="stars" aria-label={`${r.rating} out of 5`}>
                  {Array.from({ length: r.rating }, (_, k) => (
                    <Star key={k} size={15} fill="currentColor" style={{ display: 'inline' }} />
                  ))}
                </span>
                <q>{r.quote}</q>
                <div className="who">
                  <i>{r.photo ? <img src={r.photo} alt="" /> : r.client_name[0]}</i>
                  <div>
                    <b>{r.client_name}</b>
                    <br />
                    <small className="muted">{[r.location, r.service_label].filter(Boolean).join(' · ')}</small>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---------------- Instagram reels ---------------- */
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** One reel card. Synced reels play silently on the page while in view; the rest show their cover. */
function ReelCard({ reel, onOpen, broken, onBroken }) {
  const ref = useRef(null)
  const playable = reel.video_url && !broken
  useEffect(() => {
    const v = ref.current
    if (!v || !playable || reducedMotion()) return undefined
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().catch(() => {})
        else v.pause()
      },
      { threshold: 0.6 },
    )
    io.observe(v)
    return () => io.disconnect()
  }, [playable])
  return (
    <button type="button" className="reel rv-up" onClick={onOpen} aria-label={`Play reel: ${reel.title}`}>
      {playable ? (
        <video
          ref={ref}
          src={reel.video_url}
          poster={reel.thumbnail || undefined}
          muted
          loop
          playsInline
          preload="metadata"
          onError={onBroken}
          aria-hidden="true"
          tabIndex={-1}
        />
      ) : (
        <Media image={reel.thumbnail} art={reel.art} options={reel.art_options} alt="" />
      )}
      <i className="play">
        <Play size={18} fill="#fff" color="#fff" />
      </i>
      <span className="cap">{reel.title}</span>
    </button>
  )
}

/** Full-screen player: the reel itself with sound (or Instagram's own player for hand-added reels). */
function ReelPlayer({ reels, index, broken, onIndex, onClose }) {
  const r = reels[index]
  const n = reels.length
  useEffect(() => {
    const key = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight' && n > 1) onIndex((index + 1) % n)
      if (e.key === 'ArrowLeft' && n > 1) onIndex((index - 1 + n) % n)
    }
    addEventListener('keydown', key)
    document.body.style.overflow = 'hidden'
    return () => {
      removeEventListener('keydown', key)
      document.body.style.overflow = ''
    }
  }, [index, n, onClose, onIndex])
  if (!r) return null
  const video = r.video_url && !broken[r.id]
  // Portal to <body>: the page wrapper is transformed by its entrance animation, which would trap a fixed overlay.
  return createPortal(
    <div className="reelbox" role="dialog" aria-modal="true" aria-label={r.title} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <button className="x" aria-label="Close" onClick={onClose}>
        ✕
      </button>
      {n > 1 && (
        <button className="pv" aria-label="Previous reel" onClick={() => onIndex((index - 1 + n) % n)}>
          <ArrowLeft size={20} />
        </button>
      )}
      <div className="reelbox-in">
        <div className={cx('reelbox-media', !video && 'embed')}>
          {video ? (
            <video key={r.id} src={r.video_url} poster={r.thumbnail || undefined} controls autoPlay playsInline />
          ) : r.embed_url ? (
            <iframe key={r.id} src={r.embed_url} title={r.title} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
          ) : (
            <Media image={r.thumbnail} art={r.art} options={r.art_options} alt={r.title} />
          )}
        </div>
        <div className="reelbox-tx">
          <small>
            {n > 1 ? `${pad2(index + 1)} / ${pad2(n)}` : 'Reel'}
            {r.posted_at && ` · ${new Date(r.posted_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`}
          </small>
          <h3>{r.title}</h3>
          {r.caption && <p>{r.caption}</p>}
          {r.url && (
            <a className="btn btn-o" href={r.url} target="_blank" rel="noopener noreferrer">
              Watch on Instagram <ArrowRight size={16} className="ar" />
            </a>
          )}
        </div>
      </div>
      {n > 1 && (
        <button className="nx" aria-label="Next reel" onClick={() => onIndex((index + 1) % n)}>
          <ArrowRight size={20} />
        </button>
      )}
    </div>,
    document.body,
  )
}

export function InstaGrid({ reels, handle, url }) {
  const [open, setOpen] = useState(null)
  const [broken, setBroken] = useState({})
  const railRef = useRef(null)
  const close = useCallback(() => setOpen(null), [])
  if (!reels.length) return null
  const scroll = (d) => railRef.current?.scrollBy({ left: d * railRef.current.clientWidth * 0.8, behavior: reducedMotion() ? 'auto' : 'smooth' })
  return (
    <section className="flush">
      <div className="wrap">
        <div className="head">
          <div>
            <span className="eyebrow">{handle || '@national_interior_'}</span>
            <h2 className="rv-up">
              See Our Work <em>in Action.</em>
            </h2>
          </div>
          <div className="reel-head-actions">
            {reels.length > 4 && (
              <div className="ctrl">
                <button aria-label="Scroll reels left" onClick={() => scroll(-1)}>
                  <ArrowLeft size={18} />
                </button>
                <button aria-label="Scroll reels right" onClick={() => scroll(1)}>
                  <ArrowRight size={18} />
                </button>
              </div>
            )}
            <a className="btn btn-o" href={url} target="_blank" rel="noopener noreferrer">
              Follow on Instagram <ArrowRight size={16} className="ar" />
            </a>
          </div>
        </div>
        <div className="reels" ref={railRef}>
          {reels.map((r, i) => (
            <ReelCard key={r.id} reel={r} broken={broken[r.id]} onBroken={() => setBroken((b) => ({ ...b, [r.id]: true }))} onOpen={() => setOpen(i)} />
          ))}
        </div>
      </div>
      {open != null && <ReelPlayer reels={reels} index={open} broken={broken} onIndex={setOpen} onClose={close} />}
    </section>
  )
}

/* ---------------- Lightbox ---------------- */
export function Lightbox({ items, index, onClose, onIndex }) {
  useEffect(() => {
    if (index == null) return undefined
    const key = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') onIndex((index + 1) % items.length)
      if (e.key === 'ArrowLeft') onIndex((index - 1 + items.length) % items.length)
    }
    addEventListener('keydown', key)
    document.body.style.overflow = 'hidden'
    return () => {
      removeEventListener('keydown', key)
      document.body.style.overflow = ''
    }
  }, [index, items.length, onClose, onIndex])
  if (index == null || !items[index]) return null
  const it = items[index]
  return createPortal(
    <div className="lbx" onClick={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true">
      <button className="x" aria-label="Close" onClick={onClose}>
        ✕
      </button>
      {items.length > 1 && (
        <button className="pv" aria-label="Previous" onClick={() => onIndex((index - 1 + items.length) % items.length)}>
          <ArrowLeft size={20} />
        </button>
      )}
      <div className="frame">
        <Media image={it.image} art={it.art} options={it.art_options} alt={it.caption} />
      </div>
      {items.length > 1 && (
        <button className="nx" aria-label="Next" onClick={() => onIndex((index + 1) % items.length)}>
          <ArrowRight size={20} />
        </button>
      )}
      <div className="cap">
        {it.caption} · {index + 1}/{items.length}
      </div>
    </div>,
    document.body,
  )
}
