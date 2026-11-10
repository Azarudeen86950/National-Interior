import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import { LINES, useServices } from '../api'
import { MaterialsSection, ProcessSection, SubNav } from '../components/pageSections'
import { CtaBlock, iconList, Media, PageHero, Skeleton } from '../components/ui'
import { useTitle } from '../PublicLayout'

const PROMISES = [
  ['Measured on site', 'Every unit is made to your actual measurements.'],
  ['Finishes you can touch', 'Choose from physical samples at consultation.'],
  ['One accountable team', 'Design, manufacturing and installation by National Interior.'],
]

const LINE_COPY = {
  UPVC: 'Best for kitchens, wet areas, utility, windows and doors — water- and termite-resistant, low maintenance.',
  POLYWOOD: 'A lightweight PVC-based board for kitchens, wardrobes, bathroom & utility storage and TV units.',
}

const SECTIONS = [
  ['upvc', 'UPVC Works'],
  ['polywood', 'Polywood Works'],
  ['materials', 'UPVC & Polywood'],
  ['process', 'Our Process'],
]

export default function ServicesPage() {
  useTitle('Services')
  const { data: services = [], isLoading } = useServices()

  return (
    <>
      <PageHero
        crumbs={[['Services']]}
        title="UPVC & Polywood, *Under One Roof.*"
        lead="Specialist solutions for every room — the right material for each space, and one team from consultation to handover."
      >
        <div className="row-btns rv-up" style={{ marginTop: 30 }}>
          {SECTIONS.map(([id, l], i) => (
            <Link key={id} to={`#${id}`} className={`btn ${i ? 'btn-o' : 'btn-p'}`}>
              {l}
            </Link>
          ))}
        </div>
      </PageHero>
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
                <p className="lead rv-up">{LINE_COPY[key]}</p>
              </div>
              {isLoading ? (
                <Skeleton h={420} />
              ) : (
                <div className="svc-list">
                  {list.map((s) => (
                    <Link to={`/services/${s.slug}`} key={s.slug} className="svc-item rv-up">
                      <div className="im">
                        <Media image={s.cover_image} art={s.art} alt={s.title} />
                      </div>
                      <div className="tx">
                        <span className="tag">{s.category_label}</span>
                        <h3>{s.title}</h3>
                        <p>{s.short_description}</p>
                        <span className="link" style={{ display: 'inline-flex', gap: 6, alignItems: 'center', marginTop: 16 }}>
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

      <section>
        <div className="wrap grid3">
          {PROMISES.map(([t, d], i) => {
            const Icon = iconList[i]
            return (
              <div className="box hov rv-up" key={t}>
                <div className="ic">
                  <Icon size={24} strokeWidth={1.6} />
                </div>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            )
          })}
        </div>
      </section>

      <MaterialsSection />
      <ProcessSection />
      <CtaBlock />
    </>
  )
}
