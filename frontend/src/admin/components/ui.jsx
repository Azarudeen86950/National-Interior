import { ImagePlus, Search, Trash2, X } from 'lucide-react'
import { Children, cloneElement, createContext, isValidElement, useCallback, useContext, useEffect, useId, useMemo, useState } from 'react'

import { cx } from '@/shared/format'
import { IMAGE_ACCEPT, imageFileError, isHeic } from '@/shared/validate'

/* ---------- toasts ---------- */
const ToastCtx = createContext(() => {})
export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const push = useCallback((text, tone = 'ok') => {
    const id = Math.random()
    setItems((x) => [...x, { id, text, tone }])
    // Mark it leaving 200ms early so it can fade back out the way it came in.
    setTimeout(() => setItems((x) => x.map((t) => (t.id === id ? { ...t, out: true } : t))), 3000)
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 3200)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="ad-toasts" role="status">
        {items.map((t) => (
          <div key={t.id} className={cx('ad-toast', t.tone === 'bad' && 'bad', t.out && 'out')}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
export const useToast = () => useContext(ToastCtx)

/* ---------- basics ---------- */
export function Btn({ kind = 'sec', size, icon: Icon, children, className, ...rest }) {
  return (
    <button className={cx('abtn', kind, size, !children && 'icon', className)} {...rest}>
      {Icon && <Icon size={size === 'sm' ? 14 : 16} />}
      {children}
    </button>
  )
}

export const Spinner = () => <span className="ad-spin" />

export function Loading() {
  return (
    <div style={{ padding: 60, textAlign: 'center' }}>
      <Spinner />
    </div>
  )
}

export function Empty({ children }) {
  return <div className="empty">{children}</div>
}

export function PageHead({ title, sub, children }) {
  return (
    <div className="ad-pagehead">
      <div>
        <h1>{title}</h1>
        {sub && <p className="muted">{sub}</p>}
      </div>
      {children && <div className="abtns">{children}</div>}
    </div>
  )
}

export function Badge({ tone, children, plain }) {
  return <span className={cx('badge', tone && `b-${tone}`, plain && 'plain')}>{children}</span>
}

export function SearchBox({ value, onChange, placeholder = 'Search…' }) {
  return (
    <div className="ad-search">
      <Search size={15} />
      <input className="ad-input" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  )
}

/* ---------- fields ---------- */
/** Label + input + hint + error. With `error`, a single native input child is marked aria-invalid and linked to the message. */
export function Field({ label, hint, error, children }) {
  const id = useId()
  const only = Children.count(children) === 1 && isValidElement(children) && typeof children.type === 'string' ? children : null
  const input = only ? cloneElement(only, { 'aria-invalid': error ? 'true' : undefined, 'aria-describedby': error ? `${id}-err` : undefined }) : children
  return (
    <label className={cx('af', error && 'has-err')}>
      {label && <span>{label}</span>}
      {input}
      {hint && <small>{hint}</small>}
      {error && (
        <span className="err" id={`${id}-err`} role="alert">
          {error}
        </span>
      )}
    </label>
  )
}

export function Toggle({ checked, onChange, label }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="sw" />
      {label}
    </label>
  )
}

/** Image picker with preview. `value` is a URL string (saved) or a File (new); null clears. */
export function ImageInput({ value, onChange }) {
  const [error, setError] = useState('')
  const pick = (file) => {
    const msg = imageFileError(file)
    setError(msg)
    if (!msg) onChange(file)
  }
  const preview = useMemo(() => (value instanceof File ? URL.createObjectURL(value) : value || null), [value])
  useEffect(() => () => value instanceof File && URL.revokeObjectURL(preview), [value, preview])
  return (
    <div className="imgin">
      <div className="pv">
        {value instanceof File && isHeic(value) ? (
          <span className="pv-heic" title="Most browsers can’t preview HEIC — it’s converted to JPEG when you save">
            HEIC
          </span>
        ) : preview ? (
          <img src={preview} alt="" />
        ) : (
          <ImagePlus size={20} />
        )}
      </div>
      <div className="abtns">
        <label className="abtn sec sm">
          {preview ? 'Replace' : 'Upload photo'}
          <input
            type="file"
            accept={IMAGE_ACCEPT}
            hidden
            onChange={(e) => {
              if (e.target.files[0]) pick(e.target.files[0])
              e.target.value = ''
            }}
          />
        </label>
        {preview && <Btn size="sm" kind="ghost" icon={Trash2} onClick={() => onChange(null)} type="button" title="Remove photo" />}
        {error ? (
          <small className="ferr-inline" role="alert">
            {error}
          </small>
        ) : (
          <small className="muted">
            {value instanceof File && isHeic(value) ? 'iPhone photo — saved as JPEG' : 'JPG, PNG, WebP or HEIC, under 8 MB'}
          </small>
        )}
      </div>
    </div>
  )
}

/** Edits a list of text lines as a textarea, one item per line. */
export function LinesInput({ value = [], onChange, placeholder, rows = 4 }) {
  const [text, setText] = useState(value.join('\n'))
  useEffect(() => {
    if (value.join('\n') !== text.split('\n').filter((l) => l.trim()).join('\n')) setText(value.join('\n'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return (
    <textarea
      rows={rows}
      value={text}
      placeholder={placeholder}
      onChange={(e) => {
        setText(e.target.value)
        onChange(e.target.value.split('\n').map((l) => l.trim()).filter(Boolean))
      }}
    />
  )
}

/** Material comparison rows: label / score 0–5 / text. */
export function RowsInput({ value = [], onChange }) {
  const set = (i, k, v) => onChange(value.map((r, j) => (j === i ? { ...r, [k]: v } : r)))
  return (
    <div className="rows-ed">
      {value.map((r, i) => (
        <div className="r" key={i}>
          <input className="ad-input" maxLength={60} value={r.label} onChange={(e) => set(i, 'label', e.target.value)} placeholder="Label" aria-label="Row label" />
          <select className="ad-input" value={r.score} onChange={(e) => set(i, 'score', Number(e.target.value))} title="Score (0 = no meter)">
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n || '—'}
              </option>
            ))}
          </select>
          <input className="ad-input" maxLength={200} value={r.text} onChange={(e) => set(i, 'text', e.target.value)} placeholder="Description" aria-label="Row description" />
          <Btn type="button" kind="ghost" icon={X} onClick={() => onChange(value.filter((_, j) => j !== i))} title="Remove row" />
        </div>
      ))}
      <div>
        <Btn type="button" size="sm" onClick={() => onChange([...value, { label: '', score: 0, text: '' }])}>
          + Add row
        </Btn>
      </div>
    </div>
  )
}

/* ---------- overlays ---------- */
function useEsc(onClose) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [onClose])
}

const DRAWER_EXIT_MS = 250 // keep in step with .ad-drawer.out in admin.css

export function Drawer({ title, onClose, children, footer }) {
  // Closing by the user (X, overlay, Esc) plays the slide-out first; the parent unmounts us afterwards.
  const [closing, setClosing] = useState(false)
  const close = useCallback(() => {
    if (closing) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onClose()
      return
    }
    setClosing(true)
    setTimeout(onClose, DRAWER_EXIT_MS)
  }, [closing, onClose])
  useEsc(close)
  return (
    <>
      <div className={cx('ad-ov', closing && 'out')} onClick={close} />
      <aside className={cx('ad-drawer', closing && 'out')} role="dialog" aria-modal="true" aria-label={title}>
        <header>
          <h2>{title}</h2>
          <Btn kind="ghost" icon={X} onClick={close} aria-label="Close" />
        </header>
        <div className="body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </aside>
    </>
  )
}

export function Modal({ title, onClose, children, footer }) {
  useEsc(onClose)
  return (
    <>
      <div className="ad-ov" onClick={onClose} />
      <div className="ad-modal" role="dialog" aria-modal="true" aria-label={title}>
        <header>
          <h2>{title}</h2>
          <Btn kind="ghost" icon={X} onClick={onClose} aria-label="Close" />
        </header>
        <div className="body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </>
  )
}

export function useConfirm() {
  return useCallback((msg) => window.confirm(msg), [])
}
