import { useState } from 'react'

import { splitPair } from '@/shared/format'

import { layoutKey, P } from '../art'
import { Media } from './ui'

function useSwap(initial) {
  const [value, setValue] = useState(initial)
  const [fading, setFading] = useState(false)
  const swap = (next) => {
    setFading(true)
    setTimeout(() => {
      setValue(next)
      setFading(false)
    }, 220)
  }
  return [value, fading, swap]
}

/** Kitchen layout explorer — options come from the service's "options" list (L-shaped, Straight...). */
export function LayoutExplorer({ options }) {
  const items = options.map((o) => {
    const [title, desc] = splitPair(o)
    return { title, desc, key: layoutKey(title) }
  })
  const [active, setActive] = useState(0)
  const [layout, fading, swap] = useSwap(items[0]?.key || 'L')
  if (!items.length) return null
  return (
    <div className="explorer">
      <div className="ex-stage">
        <Media className={fading ? 'swap' : ''} art="kitchen" options={{ layout }} alt={`${layout} kitchen layout`} />
      </div>
      <div className="opts">
        {items.map((it, i) => (
          <button
            key={it.title}
            className={`opt ${i === active ? 'on' : ''}`}
            onClick={() => {
              setActive(i)
              swap(it.key)
            }}
          >
            <span className="sw">{it.title[0]}</span>
            <span>
              <b>{it.title}</b>
              <small>{it.desc}</small>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

const FINISHES = [
  ['Light Teak & Ivory', P.teakL, P.teak],
  ['Sage & Oak', P.sage, P.oak],
  ['Charcoal & Walnut', P.char, P.walnut],
  ['Ivory & Teak', P.white, P.teakD],
  ['Navy & Cream', P.navy, P.cream],
]

export function FinishExplorer() {
  const [active, setActive] = useState(0)
  const [fin, fading, swap] = useSwap({ upper: FINISHES[0][1], lower: FINISHES[0][2] })
  return (
    <div className="explorer">
      <div className="ex-stage">
        <Media className={fading ? 'swap' : ''} art="kitchen" options={{ layout: 'L', ...fin }} alt="Kitchen finish preview" />
      </div>
      <div className="opts">
        {FINISHES.map(([t, u, l], i) => (
          <button
            key={t}
            className={`opt ${i === active ? 'on' : ''}`}
            onClick={() => {
              setActive(i)
              swap({ upper: u, lower: l })
            }}
          >
            <span className="sw" style={{ background: `linear-gradient(135deg,${u} 50%,${l} 50%)` }} />
            <span>
              <b>{t}</b>
              <small>Upper / base shutters</small>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

const SPOTS = [
  [50, 7, 'Loft storage', 'Seasonal bags, suitcases and bedding stay out of the way.'],
  [52, 20, 'Hanging zone', 'Full-height rail for shirts, sarees and formal wear.'],
  [52, 42, 'Adjustable shelves', 'Folded clothing, re-positionable as needs change.'],
  [52, 70, 'Drawers', 'Drawers for innerwear and accessories.'],
  [33, 55, 'Sliding shutters', 'Space-saving panels for compact bedrooms.'],
]

export function WardrobeHotspots({ image }) {
  const [tip, setTip] = useState(null)
  return (
    <div className="ex-stage" style={{ aspectRatio: '16/10' }}>
      <Media image={image} art="wardrobe" alt="Inside a wardrobe" />
      {SPOTS.map(([x, y, t, d]) => (
        <button
          key={t}
          className="hs"
          style={{ left: `${x}%`, top: `${y}%` }}
          aria-label={t}
          onMouseEnter={() => setTip({ x, y, t, d })}
          onFocus={() => setTip({ x, y, t, d })}
          onClick={() => setTip({ x, y, t, d })}
          onMouseLeave={() => setTip(null)}
          onBlur={() => setTip(null)}
        >
          +
        </button>
      ))}
      <div className={`hs-tip ${tip ? 'show' : ''}`} style={tip ? { left: `${Math.min(tip.x + 3, 68)}%`, top: `${Math.min(tip.y + 3, 74)}%` } : undefined}>
        {tip && (
          <>
            <b>{tip.t}</b>
            <br />
            {tip.d}
          </>
        )}
      </div>
    </div>
  )
}
