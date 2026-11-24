import { useEffect, useRef, useState } from 'react'

import { useSettings } from './api'

const REVEAL = '.rv-up:not(.in-view), .rv-clip:not(.in-view), .rv-scale:not(.in-view)'

/**
 * Reveal-on-scroll for the whole page: watches `root` for elements with .rv-up / .rv-clip / .rv-scale
 * (including ones that render later, after data loads) and adds .in-view as they enter the viewport.
 */
export function useRevealObserver(rootRef, key) {
  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('in-view')
            io.unobserve(e.target)
          }
        }),
      { threshold: 0.12, rootMargin: '0px 0px -40px' },
    )
    const scan = () => {
      root.querySelectorAll(REVEAL).forEach((el) => {
        if (el.dataset.rvSeen) return
        el.dataset.rvSeen = '1'
        const p = el.parentElement
        const stagger =
          el.classList.contains('pj') || ['grid3', 'reels', 'svc-list', 'stagger'].some((c) => p?.classList.contains(c))
        if (stagger) el.style.transitionDelay = `${([...p.children].indexOf(el) % 4) * 0.08}s`
        io.observe(el)
      })
    }
    scan()
    const mo = new MutationObserver(scan)
    mo.observe(root, { childList: true, subtree: true })
    return () => {
      io.disconnect()
      mo.disconnect()
    }
  }, [rootRef, key])
}

export function useScrollY() {
  const [y, setY] = useState(0)
  useEffect(() => {
    let raf = 0
    const on = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => setY(window.scrollY))
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', on)
    }
  }, [])
  return y
}

/** Gentle parallax: translates the element by a fraction of its distance from the viewport centre. */
export function useParallax(strength = 0.08) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    let raf = 0
    const on = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const r = el.parentElement.getBoundingClientRect()
        const d = r.top + r.height / 2 - innerHeight / 2
        el.style.transform = `translateY(${(-d * strength).toFixed(1)}px) scale(1.12)`
      })
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [strength])
  return ref
}

/** Counts up from 0 when the element scrolls into view. */
export function useCountUp(target, duration = 1600) {
  const ref = useRef(null)
  const [value, setValue] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el || !target) return undefined
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(target)
      return undefined
    }
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const t0 = performance.now()
      const tick = (t) => {
        const p = Math.min(1, (t - t0) / duration)
        setValue(Math.round(target * (1 - Math.pow(1 - p, 3))))
        if (p < 1) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    io.observe(el)
    return () => io.disconnect()
  }, [target, duration])
  return [ref, value]
}

export const DEFAULT_BUSINESS_NAME = 'National Interior'

/** The company name from Website details (falls back to the original name while settings load). */
export function useBusinessName() {
  const { data: s } = useSettings()
  return s?.business_name?.trim() || DEFAULT_BUSINESS_NAME
}

/** Contact details from Site settings, plus a WhatsApp link builder. */
export function useContact() {
  const { data: s } = useSettings()
  const wa = (s?.whatsapp || '').replace(/\D/g, '')
  const name = s?.business_name?.trim() || DEFAULT_BUSINESS_NAME
  const defaultMsg = `Hi ${name}, I'd like a free consultation for my home.`
  return {
    settings: s,
    name,
    hasWhatsapp: wa.length >= 10,
    waUrl: (msg) => (wa.length >= 10 ? `https://wa.me/${wa}?text=${encodeURIComponent(msg || defaultMsg)}` : null),
    phone: s?.phone || '',
    telUrl: s?.phone ? `tel:${s.phone.replace(/[^\d+]/g, '')}` : null,
    instagram: s?.instagram_url || 'https://www.instagram.com/national_interior_/',
  }
}
