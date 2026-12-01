import { useSearchParams } from 'react-router-dom'

import { PROJECT_FILTERS, useProjects, useReels } from '../api'
import { ProjectsProof, SubNav } from '../components/pageSections'
import { CategoryRibbon, MotionFilters, ProjectShowcase } from '../components/projectMotion'
import { ProjectGrid } from '../components/sections'
import { CtaBlock, PageHero, Skeleton } from '../components/ui'
import { useTitle } from '../PublicLayout'

const SECTIONS = [
  ['featured', 'Signature Work'],
  ['gallery', 'All Projects'],
  ['reviews', 'Reviews'],
  ['instagram', 'Instagram'],
]
const SECTIONS_NO_REELS = SECTIONS.filter(([id]) => id !== 'instagram')
const LABEL = Object.fromEntries(PROJECT_FILTERS)

export default function ProjectsPage() {
  useTitle('Projects', {
    description: 'Modular kitchens, wardrobes, windows & doors, TV units and pooja units we have completed in Coimbatore and across Tamil Nadu.',
  })
  const [params, setParams] = useSearchParams()
  const filter = params.get('category') || 'ALL'
  const { data: projects = [], isLoading } = useProjects()
  const shown = projects.filter((p) => filter === 'ALL' || p.category === filter)
  // Featured projects lead the showcase; the rest follow in their saved order.
  const signature = [...projects].sort((a, b) => Number(b.is_featured) - Number(a.is_featured))
  const categories = [...new Set(projects.map((p) => LABEL[p.category] || p.category_label))]
  const { data: reels = [] } = useReels()
  // The Instagram tab only appears once there are reels to play.
  const sections = (reels.length ? SECTIONS : SECTIONS_NO_REELS).filter(([id]) => id !== 'featured' || projects.length)

  return (
    <>
      <PageHero
        crumbs={[['Projects']]}
        title="Real Homes. *Real Transformations.*"
        lead="Modular kitchens, wardrobes, windows & doors, TV units and pooja units — plus customer reviews and Instagram walkthroughs."
      />
      <SubNav items={sections} />

      {projects.length > 0 && (
        <section id="featured" className="anchor dark psc-sec">
          <div className="wrap">
            <div className="head">
              <div>
                <span className="eyebrow">Signature work</span>
                <h2 className="rv-up">
                  Spaces We&apos;ve <em>Brought to Life.</em>
                </h2>
              </div>
              <p className="lead rv-up">
                <b>{String(projects.length).padStart(2, '0')} projects</b> across {categories.length} kinds of work.
              </p>
            </div>
            <ProjectShowcase projects={signature} />
          </div>
        </section>
      )}

      {categories.length > 0 && <CategoryRibbon items={categories} />}

      <section id="gallery" className="anchor">
        <div className="wrap">
          <div className="head">
            <div>
              <span className="eyebrow">Project gallery</span>
              <h2 className="rv-up">
                All <em>Projects.</em>
              </h2>
            </div>
            {projects.length > 0 && (
              <MotionFilters value={filter} onChange={(k) => setParams(k === 'ALL' ? {} : { category: k }, { replace: true, preventScrollReset: true })} projects={projects} />
            )}
          </div>
          {isLoading ? (
            <Skeleton h={600} />
          ) : (
            <ProjectGrid
              link={false}
              projects={shown}
              key={filter}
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
