import { Camera as Instagram, Clock, Mail, MapPin, Phone } from 'lucide-react'

import { formatPhone } from '@/shared/format'

import { Assistant, EnquiryForm } from '../components/forms'
import { PageHero } from '../components/ui'
import { useContact } from '../hooks'
import { useTitle } from '../PublicLayout'

export default function ContactPage() {
  useTitle('Contact')
  const { settings: s, waUrl, telUrl, instagram } = useContact()
  const wa = waUrl()
  const rows = [
    [MapPin, s?.address || s?.area, s?.map_link],
    s?.business_hours && [Clock, s.business_hours],
    telUrl && [Phone, [s.phone, s.phone_2].filter(Boolean).map(formatPhone).join(' · '), telUrl],
    s?.email && [Mail, s.email, `mailto:${s.email}`],
    [Instagram, s?.instagram_handle || '@national_interior_', instagram],
  ].filter(Boolean)

  return (
    <>
      <PageHero
        crumbs={[['Contact']]}
        title="Let's Talk About *Your Home.*"
        lead="Leave a few details and we'll call you back — or message us on WhatsApp for the quickest reply."
      />
      <section className="flush">
        <div className="wrap grid2">
          <div>
            <Assistant />
            <div className="box" style={{ marginTop: 20 }}>
              <h3>Visit or call</h3>
              <ul className="chk" style={{ marginTop: 18 }}>
                {rows.map(([Icon, text, href]) => (
                  <li key={text}>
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
          </div>
          <div className="box" style={{ padding: 34 }}>
            <h3 style={{ marginBottom: 22 }}>Request a free consultation</h3>
            <EnquiryForm />
          </div>
        </div>
      </section>
      {s?.map_embed_url && (
        <section>
          <div className="wrap">
            <div className="map rv-clip">
              <iframe src={s.map_embed_url} title="National Interior on Google Maps" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
            </div>
          </div>
        </section>
      )}
      <div style={{ height: 'clamp(72px,10vw,140px)' }} />
    </>
  )
}
