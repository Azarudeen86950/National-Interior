import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { useLocation } from 'react-router-dom'

import { apiErrorMessage } from '@/shared/api/client'

import { submitEnquiry, useServices } from '../api'
import { useContact } from '../hooks'

const PROPERTY = [
  ['APARTMENT', 'Apartment'],
  ['HOUSE', 'Independent house'],
  ['VILLA', 'Villa'],
  ['COMMERCIAL', 'Commercial / office'],
]
const BUDGETS = ['Under ₹1 lakh', '₹1–3 lakh', '₹3–6 lakh', '₹6 lakh+', 'Not sure yet']
const PHONE_RE = /^(?:\+?91[\s-]?)?0?[6-9]\d{4}[\s-]?\d{5}$/

function waSummary(d, serviceTitle) {
  return [
    "Hi National Interior, I'd like a free consultation.",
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
export function EnquiryForm({ defaultService = '' }) {
  const { data: services = [] } = useServices()
  const { waUrl } = useContact()
  const location = useLocation()
  const [form, setForm] = useState({ name: '', phone: '', email: '', location: '', service: defaultService, property_type: 'APARTMENT', budget: '', message: '', website: '' })
  const [state, setState] = useState({ busy: false, error: '', done: null })
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    if (!PHONE_RE.test(form.phone.trim())) {
      setState((s) => ({ ...s, error: 'Please enter a valid 10-digit mobile number.' }))
      return
    }
    setState({ busy: true, error: '', done: null })
    try {
      const res = await submitEnquiry({ ...form, service: form.service || null, source: 'WEBSITE', source_page: location.pathname })
      setState({ busy: false, error: '', done: res.reference })
    } catch (err) {
      setState({ busy: false, error: apiErrorMessage(err), done: null })
    }
  }

  const serviceTitle = services.find((s) => s.slug === form.service)?.title
  if (state.done) {
    const wa = waUrl(waSummary(form, serviceTitle))
    return (
      <div className="ok" role="status">
        <b>Thank you, {form.name.split(' ')[0]}!</b>
        Your enquiry is with us (ref. {state.done}). Our team will call you on {form.phone} shortly.
        {wa && (
          <div style={{ marginTop: 16 }}>
            <a className="btn btn-wa" href={wa} target="_blank" rel="noopener noreferrer">
              Also send on WhatsApp <ArrowRight size={16} className="ar" />
            </a>
          </div>
        )}
      </div>
    )
  }

  return (
    <form className="form" onSubmit={submit} noValidate={false}>
      <label>
        Your name
        <input required value={form.name} onChange={set('name')} placeholder="Full name" autoComplete="name" />
      </label>
      <label>
        Mobile / WhatsApp number
        <input required value={form.phone} onChange={set('phone')} inputMode="tel" placeholder="10-digit number" autoComplete="tel" />
      </label>
      <label>
        Location
        <input required value={form.location} onChange={set('location')} placeholder="e.g. Podanur, Coimbatore" />
      </label>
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
      <label className="full">
        Email (optional)
        <input type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" autoComplete="email" />
      </label>
      <label className="full">
        Requirements
        <textarea value={form.message} onChange={set('message')} placeholder="Tell us about your space — rooms, size, what you'd like done" />
      </label>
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
  const { waUrl } = useContact()
  const location = useLocation()
  const [ans, setAns] = useState([])
  const [who, setWho] = useState({ name: '', phone: '' })
  const [state, setState] = useState({ busy: false, error: '', done: null })
  const step = ans.length
  const total = QUESTIONS.length + 1
  const message = `Interested in: ${ans[0]}. Material: ${ans[1]}. Property: ${ans[2]}. Timeline: ${ans[3]}.`

  const reset = () => {
    setAns([])
    setState({ busy: false, error: '', done: null })
  }

  const send = async (e) => {
    e.preventDefault()
    if (!PHONE_RE.test(who.phone.trim())) {
      setState((s) => ({ ...s, error: 'Please enter a valid 10-digit mobile number.' }))
      return
    }
    setState({ busy: true, error: '', done: null })
    try {
      const res = await submitEnquiry({
        name: who.name,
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
      setState({ busy: false, error: apiErrorMessage(err), done: null })
    }
  }

  const wa = waUrl(`Hi National Interior! ${message}${who.name ? ` — ${who.name}` : ''}`)
  return (
    <div className="asst">
      <span className="eyebrow">Project enquiry assistant</span>
      {state.done ? (
        <>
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
        <form onSubmit={send}>
          <div className="q">Great — where can we reach you?</div>
          <div className="summary">
            {ans.map((a) => (
              <span className="tag" key={a}>
                {a}
              </span>
            ))}
          </div>
          <div className="form">
            <label>
              Name
              <input required value={who.name} onChange={(e) => setWho((w) => ({ ...w, name: e.target.value }))} placeholder="Your name" />
            </label>
            <label>
              Mobile number
              <input required inputMode="tel" value={who.phone} onChange={(e) => setWho((w) => ({ ...w, phone: e.target.value }))} placeholder="10-digit number" />
            </label>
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
