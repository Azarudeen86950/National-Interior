import { Hand, Handshake, Ruler } from 'lucide-react'

import { useServices } from '../api'
import { MaterialsSection, ProcessSection, SubNav } from '../components/pageSections'
import { Accent, CtaBlock, PageHero, Skeleton } from '../components/ui'
import { WorksIndex } from '../components/worksIndex'
import { useContact } from '../hooks'
import { useTitle } from '../PublicLayout'

const PROMISES = [
  'Measured on site: Every unit is made to your actual measurements.',
  'Finishes you can touch: Choose from physical samples at consultation.',
  'One accountable team: Design, manufacturing and installation by {business_name}.',
]
/** Measured on site → ruler, finishes you can touch → hand, one accountable team → handshake. */
const PROMISE_ICONS = [Ruler, Hand, Handshake]

const SECTIONS = [
  ['works', 'All Works'],
  ['materials', 'Comparison'],
  ['process', 'Our Process'],
]

export default function ServicesPage() {
  useTitle('Services', {
    description: 'UPVC and Plywood modular kitchens, wardrobes, windows & doors, TV units and full-home interiors — compare materials, see our process and get a free consultation.',
  })
  const { settings: s, name } = useContact()
  const { data: services = [], isLoading } = useServices()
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

      <section id="works" className="anchor">
        <div className="wrap">
          <div className="head">
            <div>
              <span className="eyebrow">Our works</span>
              <h2 className="rv-up">
                <Accent text={s?.works_title || 'All *Works.*'} />
              </h2>
            </div>
            <p className="lead rv-up">
              {s?.works_intro || 'Kitchens, wardrobes, windows, lofts and full-home interiors — each made to measure in the right material for the space.'}
            </p>
          </div>
          {isLoading ? (
            <Skeleton h={420} />
          ) : (
            <WorksIndex services={services} />
          )}
        </div>
      </section>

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
