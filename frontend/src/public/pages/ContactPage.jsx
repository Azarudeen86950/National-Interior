import { ArrowRight, Camera as Instagram, CirclePlay as Youtube, Clock, Mail, MapPin, Phone, Users as Facebook } from 'lucide-react'
import { useState } from 'react'

import { formatPhone } from '@/shared/format'

import { Assistant, EnquiryForm } from '../components/forms'
import { LineSwitch } from '../components/sections'
import { PageHero } from '../components/ui'
import { useContact } from '../hooks'
import { useTitle } from '../PublicLayout'

export default function ContactPage() {
  useTitle('Contact', {
    description: 'Request a free consultation, call or message us on WhatsApp. Visit our studio in Podanur, Coimbatore — serving homes across Tamil Nadu.',
  })
  const { settings: s, waUrl, telUrl, instagram, name } = useContact()
  // One way to enquire, two speeds: the full form, or the tap-through assistant.
  const [mode, setMode] = useState('form')
  const wa = waUrl()
  // The map works without setup: it searches Google Maps for the business at its address. An exact
  // embed link or Maps link saved under Website → Company & contact takes priority.
  const place = [name, s?.address || s?.area].filter(Boolean).join(', ')
  const mapSrc = s?.map_embed_url || (s && place ? `https://maps.google.com/maps?q=${encodeURIComponent(place)}&z=15&output=embed` : '')
  const directions = s?.map_link || (s && place ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}` : '')
  const rows = [
    [MapPin, s?.address || s?.area, directions],
    s?.business_hours && [Clock, s.business_hours],
    telUrl && [Phone, [s.phone, s.phone_2].filter(Boolean).map(formatPhone).join(' · '), telUrl],
    s?.email && [Mail, s.email, `mailto:${s.email}`],
    [Instagram, s?.instagram_handle || '@national_interior_', instagram],
    s?.facebook_url && [Facebook, 'Facebook', s.facebook_url],
    s?.youtube_url && [Youtube, 'YouTube', s.youtube_url],
  ].filter(Boolean)

  return (
    <>
      <PageHero
        crumbs={[['Contact']]}
        title="Let's Talk About *Your Home.*"
        lead="Leave a few details and we'll call you back — or message us on WhatsApp for the quickest reply."
      />
      <section className="flush">
        {/* Switch on its own row, so the form and the contact column start and end level with each other. */}
        <div className="wrap contact-grid">
          <div className="contact-switch">
            <LineSwitch
              options={[
                ['form', 'Quick form'],
                ['guide', 'Guide me'],
              ]}
              value={mode}
              onChange={setMode}
            />
          </div>
          <div className="contact-main">
            {mode === 'form' ? (
              <div className="box pad-l">
                <h3 style={{ marginBottom: 22 }}>Request a free consultation</h3>
                <EnquiryForm />
              </div>
            ) : (
              <Assistant />
            )}
          </div>
          <div className="contact-side">
            <div className="box">
              <h3>Visit or call</h3>
              <ul className="chk" style={{ marginTop: 18 }}>
                {rows.map(([Icon, text, href], i) => (
                  <li key={i}>
                    <Icon size={18} />
                    {href ? (
                      <a href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer" className="link" style={{ fontWeight: 500 }}>
                        {text}
                      </a>
                    ) : (
                      <span>{text}</span>
                    )}
                  </li>
                ))}
              </ul>
              <p className="muted" style={{ marginTop: 14, fontSize: '.9rem' }}>
                Serving {s?.service_area ? s.service_area.replace(/^All/, 'all') : 'all of Tamil Nadu'}.
              </p>
              {wa && (
                <a className="btn btn-wa" href={wa} target="_blank" rel="noopener noreferrer" style={{ marginTop: 18 }}>
                  Chat on WhatsApp
                </a>
              )}
            </div>
            {mapSrc && (
              <div className="map map-side">
                <iframe src={mapSrc} title={`${name} on Google Maps`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
                {directions && (
                  <a href={directions} target="_blank" rel="noopener noreferrer" className="map-dir">
                    Get directions <ArrowRight size={14} />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
      <div style={{ height: 'clamp(72px,10vw,140px)' }} />
    </>
  )
}
