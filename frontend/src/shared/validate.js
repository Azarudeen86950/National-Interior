/**
 * Form validation shared by the public site and the admin panel.
 * The backend runs the same checks (backend/apps/core/validators.py) — this copy only gives instant feedback.
 *
 * A schema maps a field name to a list of rules. A rule is (value, allValues) => message | ''.
 * Every rule except `required` passes when the value is blank, so optional fields stay optional.
 */
import axios from 'axios'
import { useCallback, useState } from 'react'

const blank = (v) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0)
const str = (v) => String(v ?? '').trim()
const optional = (test) => (v, all) => (blank(v) ? '' : test(v, all))

export const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N}\p{M}\s.'&(),/-]*$/u
export const MOBILE_RE = /^(?:\+?91[\s-]?)?0?[6-9]\d{4}[\s-]?\d{5}$/
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

export const required = (msg = 'This field is required.') => (v) => (blank(v) ? msg : '')

export const maxLen = (n) => optional((v) => (str(v).length > n ? `Keep it under ${n} characters.` : ''))
export const minLen = (n) => optional((v) => (str(v).length < n ? `Enter at least ${n} characters.` : ''))

export const name = optional((v) => {
  const s = str(v).replace(/\s+/g, ' ')
  if (s.length < 2) return 'Enter at least 2 characters.'
  if (!NAME_RE.test(s) || !/\p{L}/u.test(s)) return "Use letters, spaces and . ' - & only."
  return ''
})

export const mobile = optional((v) => (MOBILE_RE.test(str(v)) ? '' : 'Enter a valid 10-digit mobile number.'))

/** Mobile or landline: 10–13 digits, with spaces, dashes, + and brackets allowed. */
export const phone = optional((v) => {
  const s = str(v)
  const digits = s.replace(/\D/g, '').length
  return /^\+?[\d\s\-()]{6,20}$/.test(s) && digits >= 10 && digits <= 13 ? '' : 'Enter a valid phone number with area or country code.'
})

export const whatsapp = optional((v) => (/^\d{11,15}$/.test(str(v).replace(/[\s\-+]/g, '')) ? '' : 'Enter digits with country code, e.g. 919876543210.'))

export const email = optional((v) => (EMAIL_RE.test(str(v)) ? '' : 'Enter a valid email address.'))

export const url = optional((v) => {
  try {
    const u = new URL(str(v))
    return u.protocol === 'https:' || u.protocol === 'http:' ? '' : 'Link must start with https://'
  } catch {
    return 'Enter a full link starting with https://'
  }
})

export const gstin = optional((v) => (GSTIN_RE.test(str(v).toUpperCase()) ? '' : 'Enter a valid 15-character GSTIN, e.g. 33ABCDE1234F1Z5.'))

export const number = ({ min, max, integer = false, label = 'a number' } = {}) =>
  optional((v) => {
    const n = Number(v)
    if (!Number.isFinite(n)) return `Enter ${label}.`
    if (integer && !Number.isInteger(n)) return 'Enter a whole number.'
    if (min !== undefined && n < min) return `Must be at least ${min}.`
    if (max !== undefined && n > max) return `Must be ${max} or less.`
    return ''
  })

/** At most `n` digits after the decimal point (money and quantities are stored to 2 decimals). */
export const decimals = (n = 2) =>
  optional((v) => (new RegExp(`^-?\\d*(\\.\\d{0,${n}})?$`).test(String(v).trim()) ? '' : `Use at most ${n} decimal places.`))

export const password = optional((v) => {
  const s = String(v)
  if (s.length < 8) return 'Use at least 8 characters.'
  if (s.length > 128) return 'Keep it under 128 characters.'
  if (/^\d+$/.test(s)) return "Can't be only numbers."
  if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) return 'Mix letters and numbers.'
  return ''
})

export const matches = (field, msg) => (v, all) => (v === all[field] ? '' : msg)
export const differs = (field, msg) => optional((v, all) => (v !== all[field] ? '' : msg))

/** For <input type="datetime-local"> / Date values: must be in the future (5-minute grace). */
export const future = (msg = 'Pick a time in the future.') => optional((v) => (new Date(v).getTime() >= Date.now() - 5 * 60_000 ? '' : msg))

/** Date on or after another date field (both YYYY-MM-DD). */
export const onOrAfter = (field, msg) => optional((v, all) => (!all[field] || v >= all[field] ? '' : msg))

/** Runs a schema. Returns { field: message } for the fields that failed (first failing rule wins). */
export function validate(values, schema) {
  const errors = {}
  for (const [key, rules] of Object.entries(schema)) {
    for (const rule of rules) {
      const msg = rule(values[key], values)
      if (msg) {
        errors[key] = msg
        break
      }
    }
  }
  return errors
}

/** DRF 400 body → { field: message } so server-side errors land under the right input. */
export function fieldErrors(error) {
  const data = axios.isAxiosError(error) && error.response?.status === 400 ? error.response.data : null
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {}
  const out = {}
  for (const [k, v] of Object.entries(data)) {
    if (k === 'non_field_errors' || k === 'detail') continue
    const first = Array.isArray(v) ? v.find((x) => typeof x === 'string') : typeof v === 'string' ? v : null
    if (first) out[k] = first
  }
  return out
}

/** Moves focus to the first field the browser marks invalid, after React has rendered the errors. */
export function focusFirstError(root = document) {
  requestAnimationFrame(() => {
    const el = root.querySelector('[aria-invalid="true"]')
    if (el) {
      el.focus({ preventScroll: true })
      el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    }
  })
}

/**
 * Small state helper: `check(values)` validates against the schema, shows the messages and focuses the first one.
 * `clear(field)` drops one message when the user edits that field. `fromServer(err)` shows DRF field errors.
 */
export function useValidation(schema) {
  const [errors, setErrors] = useState({})
  const check = useCallback(
    (values, extra = {}) => {
      const e = { ...validate(values, typeof schema === 'function' ? schema(values) : schema), ...extra }
      setErrors(e)
      if (Object.keys(e).length) focusFirstError()
      return Object.keys(e).length === 0
    },
    [schema],
  )
  const clear = useCallback((field) => setErrors((e) => (field in e ? Object.fromEntries(Object.entries(e).filter(([k]) => k !== field)) : e)), [])
  const fromServer = useCallback((err) => {
    const e = fieldErrors(err)
    setErrors(e)
    if (Object.keys(e).length) focusFirstError()
    return Object.keys(e).length > 0
  }, [])
  return { errors, setErrors, check, clear, fromServer }
}

export const MAX_IMAGE_MB = 8
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
/** What the photo pickers offer. HEIC (iPhone) photos are converted to JPEG by the server. */
export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif'

/** iPhone photos: some browsers report no type for them, so the extension decides too. */
export const isHeic = (file) => /^image\/hei[cf]$/.test(file?.type || '') || /\.hei[cf]$/i.test(file?.name || '')

/** Checks a picked photo before upload (the server repeats this). Returns a message or ''. */
export function imageFileError(file) {
  if (!file) return ''
  if (!IMAGE_TYPES.includes(file.type) && !isHeic(file)) return `${file.name}: use a JPG, PNG, WebP or HEIC photo.`
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) return `${file.name} is ${(file.size / 1048576).toFixed(1)} MB — photos must be under ${MAX_IMAGE_MB} MB.`
  return ''
}

/**
 * Rules from a CMS field schema: `required`, `max`, `type` (email/url/number with min/max),
 * plus `rules: [...]` for anything extra (e.g. gstin, phone). Fields without a name (section headers) are skipped.
 */
export function rulesFromFields(fields) {
  const out = {}
  for (const f of fields) {
    if (!f.name || f.type === 'bool' || f.type === 'image') continue
    const r = []
    if (f.required) r.push(required(f.type === 'lines' ? 'Add at least one line.' : `${f.label.replace(/\s*\(.*\)$/, '')} is required.`))
    if (f.type === 'email') r.push(email)
    if (f.type === 'url') r.push(url)
    if (f.type === 'number') r.push(number({ min: f.min ?? 0, max: f.max, integer: true }))
    else if (f.max) r.push(maxLen(f.max))
    if (f.rules) r.push(...f.rules)
    if (r.length) out[f.name] = r
  }
  return out
}
