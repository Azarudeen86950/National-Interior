import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { LINES, useProjects, useReels } from '../api'
import { ProjectsProof, SubNav } from '../components/pageSections'
import { LineSwitch, ProjectFilters, ProjectGrid } from '../components/sections'
import { CtaBlock, PageHero, Skeleton } from '../components/ui'
import { useTitle } from '../PublicLayout'

const SECTIONS = [
  ['gallery', 'Our Projects'],
  ['reviews', 'Reviews'],
  ['instagram', 'Instagram'],
]
const SECTIONS_NO_REELS = SECTIONS.filter(([id]) => id !== 'instagram')

export default function ProjectsPage() {
  useTitle('Projects', {
    description: 'Kitchens, wardrobes, windows and full-home interiors we have completed in Coimbatore and across Tamil Nadu, in UPVC and Plywood.',
  })
  const [params, setParams] = useSearchParams()
  const filter = params.get('category') || 'ALL'
  const [line, setLine] = useState('ALL')
  const { data: projects = [], isLoading } = useProjects()
  const shown = projects.filter(
    (p) => (filter === 'ALL' || p.category === filter) && (line === 'ALL' || p.business_line === line || p.business_line === 'BOTH'),
  )
  const { data: reels = [] } = useReels()
  // The Instagram tab only appears once there are reels to play.
  const sections = reels.length ? SECTIONS : SECTIONS_NO_REELS

  return (
    <>
      <PageHero
        crumbs={[['Projects']]}
        title="Real Homes. *Real Transformations.*"
        lead="Kitchens, wardrobes, windows and complete homes in UPVC and Plywood — plus customer reviews and Instagram walkthroughs."
      />
      <SubNav items={sections} />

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
          {isLoading ? (
            <Skeleton h={600} />
          ) : (
            <ProjectGrid
              projects={shown}
              key={filter + line}
              empty={projects.length ? 'No projects in this category yet.' : 'Our completed homes are being photographed and will appear here soon. Meanwhile, see our latest work on Instagram.'}
            />
          )}
        </div>
      </section>

      <ProjectsProof />
      <div style={{ height: 'clamp(72px,10vw,140px)' }} />
      <CtaBlock title="Want a result like this?" />
    </>
  )
}
