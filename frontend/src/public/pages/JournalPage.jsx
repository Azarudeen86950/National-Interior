import { Fragment } from 'react'
import { Link, useParams } from 'react-router-dom'

import { formatDate } from '@/shared/format'

import { usePost, usePosts } from '../api'
import { JournalList, PostCard } from '../components/pageSections'
import { CtaBlock, Media, PageHero, Skeleton } from '../components/ui'
import { useTitle } from '../PublicLayout'
import NotFoundPage from './NotFoundPage'

/** Renders the simple post format: blank line = paragraph, "## " = heading, "- " = bullet. */
function Body({ text }) {
  return text.split(/\n\s*\n/).map((block, i) => {
    const lines = block.split('\n').filter((l) => l.trim())
    const heads = lines.filter((l) => l.startsWith('## '))
    const bullets = lines.filter((l) => l.startsWith('- '))
    const prose = lines.filter((l) => !l.startsWith('## ') && !l.startsWith('- '))
    return (
      <Fragment key={i}>
        {heads.map((l, k) => (
          <h2 key={k}>{l.slice(3)}</h2>
        ))}
        {prose.length > 0 && <p>{prose.join(' ')}</p>}
        {bullets.length > 0 && (
          <ul>
            {bullets.map((l, k) => (
              <li key={k}>{l.slice(2)}</li>
            ))}
          </ul>
        )}
      </Fragment>
    )
  })
}

/** /journal — every article, featured first. */
export default function JournalPage() {
  useTitle('Journal')
  return (
    <>
      <PageHero
        crumbs={[['Journal']]}
        title="Notes on *Better Homes.*"
        lead="Practical guides on UPVC, Polywood, kitchens, wardrobes and home planning — written from real site experience."
      />
      <JournalList />
      <CtaBlock />
    </>
  )
}

/** A single journal article. */
export function PostPage() {
  const { slug } = useParams()
  const { data: p, isLoading, isError } = usePost(slug)
  const { data: posts = [] } = usePosts()
  useTitle(p?.title)
  if (isError) return <NotFoundPage />
  if (isLoading || !p)
    return (
      <div className="wrap" style={{ paddingTop: 170 }}>
        <Skeleton h={400} />
      </div>
    )
  const more = posts.filter((x) => x.slug !== p.slug).slice(0, 3)
  return (
    <>
      <PageHero crumbs={[['Journal', '/journal'], [p.category]]} title={p.title} lead={p.excerpt}>
        <p className="muted rv-up" style={{ marginTop: 20, fontSize: '.9rem' }}>
          {p.author_name} · {formatDate(p.published_on)} · {p.read_minutes} min read
        </p>
      </PageHero>
      <section className="flush">
        <div className="wrap">
          <div className="banner rv-clip">
            <Media image={p.cover_image} art={p.art} options={p.art_options} alt={p.title} parallax />
          </div>
        </div>
      </section>
      <section>
        <div className="wrap article">
          <Body text={p.body} />
        </div>
      </section>
      {more.length > 0 && (
        <section className="flush">
          <div className="wrap">
            <div className="head">
              <div>
                <span className="eyebrow">From the journal</span>
                <h2 className="rv-up" style={{ marginTop: 16 }}>
                  Keep <em>reading.</em>
                </h2>
              </div>
              <Link to="/journal" className="link">
                All articles →
              </Link>
            </div>
            <div className="grid3">
              {more.map((x) => (
                <PostCard key={x.slug} p={x} />
              ))}
            </div>
          </div>
        </section>
      )}
      <div style={{ height: 'clamp(72px,10vw,140px)' }} />
      <CtaBlock />
    </>
  )
}
