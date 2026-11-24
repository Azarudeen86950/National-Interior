import { ArrowRight } from 'lucide-react'
import { Children, cloneElement, useEffect, useId, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'

import { apiErrorMessage } from '@/shared/api/client'
import { email, maxLen, mobile, name, required, useValidation } from '@/shared/validate'

import { submitEnquiry, useServices } from '../api'
import { useContact } from '../hooks'

const PROPERTY = [
  ['APARTMENT', 'Apartment'],
  ['HOUSE', 'Independent house'],
  ['VILLA', 'Villa'],
  ['COMMERCIAL', 'Commercial / office'],
]
const BUDGETS = ['Under ₹1 lakh', '₹1–3 lakh', '₹3–6 lakh', '₹6 lakh+', 'Not sure yet']
const ENQUIRY_RULES = {
  name: [required('Please enter your name.'), name, maxLen(120)],
  phone: [required('Please enter your mobile number.'), mobile],
  location: [required('Please tell us where the work is.'), maxLen(160)],
  email: [email, maxLen(254)],
  message: [maxLen(3000)],
}
const CALLBACK_RULES = { name: ENQUIRY_RULES.name, phone: ENQUIRY_RULES.phone }

/** A labelled input with its error message underneath; marks the input aria-invalid. */
function PField({ label, error, className, children }) {
  const id = useId()
  const input = cloneElement(Children.only(children), { 'aria-invalid': error ? 'true' : undefined, 'aria-describedby': error ? id : undefined })
  return (
    <label className={className}>
      {label}
      {input}
      {error && (
        <span className="ferr" id={id} role="alert">
          {error}
        </span>
      )}
    </label>
  )
}

function waSummary(d, serviceTitle, business) {
  return [
    `Hi ${business}, I'd like a free consultation.`,
    `Name: ${d.name}`,
    `Phone: ${d.phone}`,
    d.location && `Location: ${d.location}`,
    serviceTitle && `Service: ${serviceTitle}`,
    d.property_type && `Property: ${PROPERTY.find(([k]) => k === d.property_type)?.[1]}`,
    d.budget && `Budget: ${d.budget}`,
    d.timeline && `Timeline: ${d.timeline}`,
    d.message && `Requirements: ${d.message}`,
  ]
    .filter(Boolean)
    .join('\n')
}

/** Contact form. Saves the enquiry to the CRM, then offers a WhatsApp hand-off with the same details. */
/**
 * The "sent" moment: a teak ring draws, fills, then a white tick draws on with a small pop.
 * Seen once per enquiry, so it earns a little more motion than the rest of the UI (~1s total).
 */
function SentMark() {
  return (
    <svg className="sent-mark" viewBox="0 0 52 52" aria-hidden="true">
      <circle cx="26" cy="26" r="24" pathLength="1" />
      <path d="M15 27l7 7 15-16" pathLength="1" />
    </svg>
  )
}

const NEXT_STEPS = ['We call you within working hours', 'Free site visit and measurement', 'An itemised quotation — no lump sums']

export function EnquiryForm({ defaultService = '' }) {
  const { data: services = [] } = useServices()
  const { waUrl, name } = useContact()
  const location = useLocation()
  const [form, setForm] = useState({ name: '', phone: '', email: '', location: '', service: defaultService, property_type: 'APARTMENT', budget: '', message: '', website: '' })
  const [state, setState] = useState({ busy: false, error: '', done: null })
  const okRef = useRef(null)
  const v = useValidation(ENQUIRY_RULES)
  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }))
    v.clear(k)
  }

  const submit = async (e) => {
    e.preventDefault()
    setState((s) => ({ ...s, error: '' }))
    if (!v.check(form)) return
    setState({ busy: true, error: '', done: null })
    try {
      const res = await submitEnquiry({ ...form, name: form.name.trim(), service: form.service || null, source: 'WEBSITE', source_page: location.pathname })
      setState({ busy: false, error: '', done: res.reference })
    } catch (err) {
      setState({ busy: false, error: v.fromServer(err) ? '' : apiErrorMessage(err), done: null })
    }
  }

  // The success panel is shorter than the form it replaces; bring it into view if it landed above the screen.
  useEffect(() => {
    if (!state.done || !okRef.current) return
    const r = okRef.current.getBoundingClientRect()
    if (r.top < 80 || r.bottom > innerHeight) {
      const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches
      okRef.current.scrollIntoView({ block: 'center', behavior: smooth ? 'smooth' : 'auto' })
    }
  }, [state.done])

  const serviceTitle = services.find((s) => s.slug === form.service)?.title
  if (state.done) {
    const wa = waUrl(waSummary(form, serviceTitle, name))
    return (
      <div className="ok" role="status" ref={okRef}>
        <SentMark />
        <b>Thank you, {form.name.split(' ')[0]}!</b>
        <p>Your enquiry is with us. Our team will call you on {form.phone} shortly.</p>
        <span className="ref">Reference {state.done}</span>
        <ol className="next">
          {NEXT_STEPS.map((t, i) => (
            <li key={t}>
              <span>{i + 1}</span>
              {t}
            </li>
          ))}
        </ol>
        {wa && (
          <a className="btn btn-wa" href={wa} target="_blank" rel="noopener noreferrer" style={{ marginTop: 22 }}>
            Also send on WhatsApp <ArrowRight size={16} className="ar" />
          </a>
        )}
      </div>
    )
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <PField label="Your name" error={v.errors.name}>
        <input required maxLength={120} value={form.name} onChange={set('name')} placeholder="Full name" autoComplete="name" />
      </PField>
      <PField label="Mobile / WhatsApp number" error={v.errors.phone}>
        <input required maxLength={16} value={form.phone} onChange={set('phone')} inputMode="tel" placeholder="10-digit number" autoComplete="tel" />
      </PField>
      <PField label="Location" error={v.errors.location}>
        <input required maxLength={160} value={form.location} onChange={set('location')} placeholder="e.g. Podanur, Coimbatore" />
      </PField>
      <label>
        Service required
        <select value={form.service} onChange={set('service')}>
          <option value="">Not sure yet — advise me</option>
          {['UPVC', 'POLYWOOD'].map((line) => (
            <optgroup key={line} label={line === 'UPVC' ? 'UPVC Works' : 'Polywood Works'}>
              {services
                .filter((s) => s.business_line === line)
                .map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.title}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label>
        Property type
        <select value={form.property_type} onChange={set('property_type')}>
          {PROPERTY.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <label>
        Approximate budget
        <select value={form.budget} onChange={set('budget')}>
          <option value="">Prefer not to say</option>
          {BUDGETS.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
      </label>
      <PField className="full" label="Email (optional)" error={v.errors.email}>
        <input type="email" maxLength={254} value={form.email} onChange={set('email')} placeholder="you@example.com" autoComplete="email" />
      </PField>
      <PField className="full" label="Requirements" error={v.errors.message}>
        <textarea maxLength={3000} value={form.message} onChange={set('message')} placeholder="Tell us about your space — rooms, size, what you'd like done" />
      </PField>
      <label className="hp" aria-hidden="true">
        Website
        <input tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} />
      </label>
      {state.error && <p className="err full">{state.error}</p>}
      <div className="full row-btns" style={{ alignItems: 'center' }}>
        <button className="btn btn-p" type="submit" disabled={state.busy}>
          {state.busy ? 'Sending…' : 'Request free consultation'} <ArrowRight size={16} className="ar" />
        </button>
        <span className="ph-note">We reply within working hours. Your details are used only to contact you.</span>
      </div>
    </form>
  )
}

const QUESTIONS = [
  ['What would you like to do?', ['Modular kitchen', 'Wardrobe', 'Windows & doors', 'TV unit / living', 'Full home']],
  ['Which material are you considering?', ['UPVC', 'Polywood', 'Not sure — advise me']],
  ['What type of property?', ['Apartment', 'Independent house', 'Villa', 'Commercial']],
  ['When are you planning to start?', ['Within a month', '1–3 months', 'Just exploring']],
]
const PROPERTY_KEY = { Apartment: 'APARTMENT', 'Independent house': 'HOUSE', Villa: 'VILLA', Commercial: 'COMMERCIAL' }
const LINE_KEY = { UPVC: 'UPVC', Polywood: 'POLYWOOD' }

/** Four quick taps, then name + number. Saved as an 'Website assistant' lead, with a WhatsApp option. */
export function Assistant() {
  const { waUrl, name } = useContact()
  const location = useLocation()
  const [ans, setAns] = useState([])
  const [who, setWho] = useState({ name: '', phone: '' })
  const [state, setState] = useState({ busy: false, error: '', done: null })
  const v = useValidation(CALLBACK_RULES)
  const setWhoField = (k) => (e) => {
    setWho((w) => ({ ...w, [k]: e.target.value }))
    v.clear(k)
  }
  const step = ans.length
  const total = QUESTIONS.length + 1
  const message = `Interested in: ${ans[0]}. Material: ${ans[1]}. Property: ${ans[2]}. Timeline: ${ans[3]}.`

  const reset = () => {
    setAns([])
    setState({ busy: false, error: '', done: null })
  }

  const send = async (e) => {
    e.preventDefault()
    setState((s) => ({ ...s, error: '' }))
    if (!v.check(who)) return
    setState({ busy: true, error: '', done: null })
    try {
      const res = await submitEnquiry({
        name: who.name.trim(),
        phone: who.phone,
        service_label: ans[0],
        business_line: LINE_KEY[ans[1]] || '',
        property_type: PROPERTY_KEY[ans[2]] || '',
        timeline: ans[3],
        message,
        source: 'ASSISTANT',
        source_page: location.pathname,
      })
      setState({ busy: false, error: '', done: res.reference })
    } catch (err) {
      setState({ busy: false, error: v.fromServer(err) ? '' : apiErrorMessage(err), done: null })
    }
  }

  const wa = waUrl(`Hi ${name}! ${message}${who.name ? ` — ${who.name}` : ''}`)
  return (
    <div className="asst">
      <span className="eyebrow">Project enquiry assistant</span>
      {state.done ? (
        <>
          <SentMark />
          <div className="q">Thank you{who.name ? `, ${who.name.split(' ')[0]}` : ''}! We&apos;ll call you shortly.</div>
          <p className="muted" style={{ marginBottom: 18 }}>Reference {state.done}.</p>
          <div className="chips">
            {wa && (
              <a className="btn btn-wa" href={wa} target="_blank" rel="noopener noreferrer">
                Continue on WhatsApp
              </a>
            )}
            <button onClick={reset}>Start over</button>
          </div>
        </>
      ) : step < QUESTIONS.length ? (
        <>
          <div className="q" key={step}>
            {QUESTIONS[step][0]}
          </div>
          <div className="chips" key={`c${step}`}>
            {QUESTIONS[step][1].map((o, i) => (
              <button key={o} style={{ animationDelay: `${i * 0.05}s` }} onClick={() => setAns((a) => [...a, o])}>
                {o}
              </button>
            ))}
            {step > 0 && (
              <button onClick={() => setAns((a) => a.slice(0, -1))} style={{ borderStyle: 'dashed' }}>
                ← Back
              </button>
            )}
          </div>
        </>
      ) : (
        <form onSubmit={send} noValidate>
          <div className="q">Great — where can we reach you?</div>
          <div className="summary">
            {ans.map((a) => (
              <span className="tag" key={a}>
                {a}
              </span>
            ))}
          </div>
          <div className="form">
            <PField label="Name" error={v.errors.name}>
              <input required maxLength={120} value={who.name} onChange={setWhoField('name')} placeholder="Your name" autoComplete="name" />
            </PField>
            <PField label="Mobile number" error={v.errors.phone}>
              <input required maxLength={16} inputMode="tel" value={who.phone} onChange={setWhoField('phone')} placeholder="10-digit number" autoComplete="tel" />
            </PField>
            {state.error && <p className="err full">{state.error}</p>}
            <div className="full chips">
              <button type="submit" className="btn btn-p" disabled={state.busy} style={{ animation: 'none' }}>
                {state.busy ? 'Sending…' : 'Request a call back'}
              </button>
              <button type="button" onClick={reset}>
                Start over
              </button>
            </div>
          </div>
        </form>
      )}
      <div className="pbar">
        <i style={{ width: `${((state.done ? total : step) / total) * 100}%` }} />
      </div>
    </div>
  )
}
