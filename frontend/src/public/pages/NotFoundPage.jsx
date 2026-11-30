import { Link } from 'react-router-dom'

import { Media } from '../components/ui'
import { useTitle } from '../PublicLayout'

export default function NotFoundPage() {
  useTitle('Page not found', { noindex: true })
  return (
    <section className="phero">
      <div className="wrap grid2" style={{ alignItems: 'center' }}>
        <div>
          <span className="eyebrow">404</span>
          <h1 style={{ marginTop: 16 }}>
            This room <em>isn&apos;t built yet.</em>
          </h1>
          <p className="lead" style={{ margin: '24px 0 30px' }}>
            The page you&apos;re looking for has moved or doesn&apos;t exist.
          </p>
          <div className="row-btns">
            <Link to="/" className="btn btn-p">
              Back to home
            </Link>
            <Link to="/projects" className="btn btn-o">
              See our projects
            </Link>
          </div>
        </div>
        <div className="ex-stage">
          <Media art="before" />
        </div>
      </div>
    </section>
  )
}
