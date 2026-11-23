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

const FINISHES = [
  ['Light Teak & Ivory', P.teakL, P.teak],
  ['Sage & Oak', P.sage, P.oak],
  ['Charcoal & Walnut', P.char, P.walnut],
  ['Ivory & Teak', P.white, P.teakD],
  ['Navy & Cream', P.navy, P.cream],
]

/**
 * Kitchen planner — one preview driven by two choices: a layout (from the service's options)
 * and a shutter finish. Replaces showing the layout and finish explorers as two near-identical sections.
 */
export function KitchenPlanner({ options }) {
  const layouts = options.map((o) => {
    const [title, desc] = splitPair(o)
    return { title, desc, key: layoutKey(title) }
  })
  const [li, setLi] = useState(0)
  const [fi, setFi] = useState(0)
  const look = (l, f) => ({ layout: layouts[l]?.key || 'L', upper: FINISHES[f][1], lower: FINISHES[f][2] })
  const [view, fading, swap] = useSwap(look(0, 0))
  const pick = (l, f) => {
    if (l === li && f === fi) return
    setLi(l)
    setFi(f)
    swap(look(l, f))
  }
  const layoutName = layouts[li]?.title || 'L-shaped'
  return (
    <div className="explorer planner">
      <div className="ex-stage">
        <Media className={fading ? 'swap' : ''} art="kitchen" options={view} alt={`${layoutName} kitchen in ${FINISHES[fi][0]}`} />
        <span className="ex-cap" aria-live="polite">
          {layoutName} · {FINISHES[fi][0]}
        </span>
      </div>
      <div className="planner-side">
        {layouts.length > 0 && (
          <div>
            <small className="grp">1 · Layout</small>
            <div className="opts">
              {layouts.map((it, i) => (
                <button key={it.title} className={`opt ${i === li ? 'on' : ''}`} aria-pressed={i === li} onClick={() => pick(i, fi)}>
                  <span className="sw">{it.title[0]}</span>
                  <span>
                    <b>{it.title}</b>
                    <small>{it.desc}</small>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div>
          <small className="grp">{layouts.length > 0 ? '2 · ' : ''}Finish</small>
          <div className="swatches">
            {FINISHES.map(([t, u, l], i) => (
              <button key={t} className={`swatch ${i === fi ? 'on' : ''}`} aria-pressed={i === fi} onClick={() => pick(li, i)}>
                <span className="sw" style={{ background: `linear-gradient(135deg,${u} 50%,${l} 50%)` }} />
                <small>{t}</small>
              </button>
            ))}
          </div>
        </div>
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
  const [tip, setTipState] = useState(null)
  // The hotspots pulse to invite a tap; once the visitor has opened one, they settle.
  const [explored, setExplored] = useState(false)
  const setTip = (next) => {
    setTipState(next)
    if (next) setExplored(true)
  }
  return (
    <div className={`ex-stage ${explored ? 'explored' : ''}`} style={{ aspectRatio: '16/10' }}>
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
