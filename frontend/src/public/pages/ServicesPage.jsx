import { ArrowRight, Hand, Handshake, Ruler } from 'lucide-react'
import { Link } from 'react-router-dom'

import { LINES, useServices } from '../api'
import { MaterialsSection, ProcessSection, SubNav } from '../components/pageSections'
import { Accent, CtaBlock, Media, PageHero, Skeleton } from '../components/ui'
import { useContact } from '../hooks'
import { useTitle } from '../PublicLayout'

const PROMISES = [
  'Measured on site: Every unit is made to your actual measurements.',
  'Finishes you can touch: Choose from physical samples at consultation.',
  'One accountable team: Design, manufacturing and installation by {business_name}.',
]
/** Measured on site → ruler, finishes you can touch → hand, one accountable team → handshake. */
const PROMISE_ICONS = [Ruler, Hand, Handshake]

const LINE_COPY = {
  UPVC: 'Best for kitchens, wet areas, utility, windows and doors — water- and termite-resistant, low maintenance.',
  PLYWOOD: 'Termite-treated, edge-sealed plywood for wardrobes, TV units, pooja units and dry-area kitchen cabinets — with the widest choice of finishes.',
}

const SECTIONS = [
  ['upvc', 'UPVC Works'],
  ['plywood', 'Plywood Works'],
  ['materials', 'UPVC & Plywood'],
  ['process', 'Our Process'],
]

export default function ServicesPage() {
  useTitle('Services', {
    description: 'UPVC and Plywood modular kitchens, wardrobes, windows & doors, TV units and full-home interiors — compare materials, see our process and get a free consultation.',
  })
  const { settings: s, name } = useContact()
  const { data: services = [], isLoading } = useServices()
  const intro = { UPVC: s?.upvc_intro || LINE_COPY.UPVC, PLYWOOD: s?.plywood_intro || LINE_COPY.PLYWOOD }
  const promises = (s?.promises ?? PROMISES)
    .map((l) => String(l).split(/:(.*)/s))
    .filter(([t, d]) => t?.trim() && d?.trim())
    .slice(0, 3)

  return (
    <>
      <PageHero
        crumbs={[['Services']]}
        title={s?.services_title || 'UPVC & Plywood, *Under One Roof.*'}
        lead={s?.services_lead || 'Specialist solutions for every room — the right material for each space, and one team from consultation to handover.'}
      />
      <SubNav items={SECTIONS} />

      {LINES.map(([key, label], li) => {
        const list = services.filter((s) => s.business_line === key)
        return (
          <section key={key} id={key.toLowerCase()} className={`anchor ${li ? 'sand' : ''}`}>
            <div className="wrap">
              <div className="head">
                <div>
                  <span className="eyebrow">Business line {li + 1}</span>
                  <h2 className="rv-up">{label}</h2>
                </div>
                <p className="lead rv-up">{intro[key]}</p>
              </div>
              {isLoading ? (
                <Skeleton h={420} />
              ) : (
                <div className={`svc-list ${{ 4: 'four', 5: 'five' }[list.length] || ''}`}>
                  {list.map((s) => (
                    <Link to={`/services/${s.slug}`} key={s.slug} className="svc-item rv-up">
                      <div className="im">
                        <Media image={s.cover_image} art={s.art} alt={s.title} />
                      </div>
                      <div className="tx">
                        <span className="tag">{s.category_label}</span>
                        <h3>{s.title}</h3>
                        <p>{s.short_description}</p>
                        <span className="link go-link">
                          Explore <ArrowRight size={14} />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </section>
        )
      })}

      {promises.length > 0 && (
        <section>
          <div className="wrap">
            <div className="head">
              <div>
                <span className="eyebrow">Every project</span>
                <h2 className="rv-up" style={{ marginTop: 16 }}>
                  <Accent text={s?.promises_title || 'What You Can *Count On.*'} />
                </h2>
              </div>
            </div>
            <div className="grid3 promise">
              {promises.map(([t, desc], i) => {
                const Icon = PROMISE_ICONS[i]
                return (
                  <div className="rv-up" key={i}>
                    <span className="ic">
                      <Icon size={22} strokeWidth={1.6} />
                    </span>
                    <h3>{t.trim()}</h3>
                    <p>{desc.trim().replaceAll('{business_name}', name)}</p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>
      )}

      <MaterialsSection />
      <ProcessSection />
      <CtaBlock />
    </>
  )
}
