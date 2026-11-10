import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { LINES, useProjects } from '../api'
import { JournalSection, SubNav } from '../components/pageSections'
import { LineSwitch, ProjectFilters, ProjectGrid } from '../components/sections'
import { CtaBlock, PageHero, Skeleton } from '../components/ui'
import { useTitle } from '../PublicLayout'

const SECTIONS = [
  ['gallery', 'Our Projects'],
  ['journal', 'Journal'],
  ['reviews', 'Reviews'],
  ['instagram', 'Instagram'],
]

export default function ProjectsPage() {
  useTitle('Projects')
  const [params, setParams] = useSearchParams()
  const filter = params.get('category') || 'ALL'
  const [line, setLine] = useState('ALL')
  const { data: projects = [], isLoading } = useProjects()
  const shown = projects.filter(
    (p) => (filter === 'ALL' || p.category === filter) && (line === 'ALL' || p.business_line === line || p.business_line === 'BOTH'),
  )
  const hasSamples = projects.some((p) => p.is_sample)

  return (
    <>
      <PageHero
        crumbs={[['Projects']]}
        title="Real Homes. *Real Transformations.*"
        lead="Kitchens, wardrobes, windows and complete homes in UPVC and Polywood — plus our journal, customer reviews and Instagram walkthroughs."
      />
      <SubNav items={SECTIONS} />

      <section id="gallery" className="anchor">
        <div className="wrap">
          <div className="head">
            <div>
              <span className="eyebrow">Project gallery</span>
              <h2 className="rv-up">
                Our <em>Projects.</em>
              </h2>
            </div>
            <div style={{ display: 'grid', gap: 14, justifyItems: 'start' }}>
              <ProjectFilters value={filter} onChange={(k) => setParams(k === 'ALL' ? {} : { category: k }, { replace: true })} projects={projects} />
              <LineSwitch options={[['ALL', 'All materials'], ...LINES.map(([k, l]) => [k, l.replace(' Works', '')])]} value={line} onChange={setLine} />
            </div>
          </div>
          {isLoading ? <Skeleton h={600} /> : <ProjectGrid projects={shown} key={filter + line} />}
          {hasSamples && (
            <p className="ph-note" style={{ marginTop: 30 }}>
              Projects marked “Sample layout” are illustrative and will be replaced with completed National Interior homes.
            </p>
          )}
        </div>
      </section>

      <JournalSection />
      <div style={{ height: 'clamp(72px,10vw,140px)' }} />
      <CtaBlock title="Want a result like this?" />
    </>
  )
}
