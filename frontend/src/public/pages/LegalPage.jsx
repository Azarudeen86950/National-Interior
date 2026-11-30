import { formatDate, formatPhone } from '@/shared/format'

import { useLegal } from '../api'
import { PageHero, Skeleton } from '../components/ui'
import { useContact } from '../hooks'
import { fillText, LegalBody, legalTextValues, legalValues } from '../legal'
import { useTitle } from '../PublicLayout'
import NotFoundPage from './NotFoundPage'

const NAMES = { 'privacy-policy': 'Privacy policy', 'terms-and-conditions': 'Terms & conditions' }

/** Privacy policy / Terms & conditions — text edited under Website → Legal pages; linked from the footer only. */
export default function LegalPage({ slug }) {
  const { settings: s, name, telUrl } = useContact()
  const { data: page, isLoading, isError } = useLegal(slug)
  const text = legalTextValues(s, name)
  // Fill {business_name}-style placeholders, as the page itself does, so search results show real text.
  useTitle(NAMES[slug], { description: page ? fillText(page.intro, text) : undefined, noindex: isError })
  if (isError) return <NotFoundPage />

  return (
    <>
      <PageHero crumbs={[[NAMES[slug]]]} title={page?.title || NAMES[slug]} lead={page ? fillText(page.intro, text) : undefined} />
      <section className="legal-wrap">
        <div className="wrap">
          {isLoading || !page ? (
            <Skeleton h={600} />
          ) : (
            <article className="legal">
              <p className="legal-meta">Last updated: {formatDate(page.updated_on, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
              <LegalBody text={page.body} values={legalValues(s, name)} />
              <h2>Contact us</h2>
              <div className="legal-contact">
                <b>{name}</b>
                {s?.owner_name && <span>Contact person: {s.owner_name}</span>}
                {(s?.address || s?.area) && <span>{s.address || s.area}</span>}
                {s?.phone && (
                  <span>
                    Phone: <a href={telUrl}>{formatPhone(s.phone)}</a>
                  </span>
                )}
                {s?.email && (
                  <span>
                    Email: <a href={`mailto:${s.email}`}>{s.email}</a>
                  </span>
                )}
              </div>
            </article>
          )}
        </div>
      </section>
    </>
  )
}
