import {
  BookOpen,
  Briefcase,
  CircleHelp,
  Clapperboard,
  ExternalLink,
  Film,
  Layers,
  ListOrdered,
  MessageSquareQuote,
  Settings,
  Wrench,
} from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'

/** Every editable part of the website, shown as tabs (instead of a long sidebar list). */
export const WEBSITE_SECTIONS = [
  ['settings', 'Company & contact', Settings, 'Name, phone, WhatsApp, address, home-page text and photos', '/'],
  ['hero', 'Hero film', Film, 'The big slideshow at the top of the home page', '/'],
  ['services', 'Services', Wrench, 'UPVC and Polywood services with photos', '/services'],
  ['projects', 'Projects', Briefcase, 'Your portfolio of completed homes', '/projects'],
  ['testimonials', 'Reviews', MessageSquareQuote, 'Customer reviews shown on the Projects page', '/projects#reviews'],
  ['faqs', 'FAQs', CircleHelp, 'Questions and answers on the Services pages', '/services#materials'],
  ['process', 'Process steps', ListOrdered, 'The six-step “how we work” timeline', '/services#process'],
  ['materials', 'Materials', Layers, 'UPVC, Polywood and the comparison table', '/services#materials'],
  ['posts', 'Journal', BookOpen, 'Articles and guides', '/projects#journal'],
  ['reels', 'Instagram reels', Clapperboard, 'Tiles linking to your Instagram reels', '/projects#instagram'],
]

export default function WebsiteLayout() {
  const { pathname } = useLocation()
  const current = WEBSITE_SECTIONS.find(([key]) => pathname.startsWith(`/admin/website/${key}`)) || WEBSITE_SECTIONS[0]
  const [, , Icon, hint, publicPath] = current

  return (
    <>
      <div className="ws-head">
        <div>
          <span className="ws-kicker">Website</span>
          <p className="muted small">Pick what you want to change. Changes appear on the website as soon as you save.</p>
        </div>
        <a className="abtn sec sm" href={publicPath} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={14} /> See it on the website
        </a>
      </div>
      <nav className="ws-tabs" aria-label="Website sections">
        {WEBSITE_SECTIONS.map(([key, text, TabIcon]) => (
          <NavLink key={key} to={`/admin/website/${key}`} className={({ isActive }) => (isActive ? 'on' : '')}>
            <TabIcon size={16} />
            {text}
          </NavLink>
        ))}
      </nav>
      <div className="ws-hint">
        <Icon size={16} /> {hint}
      </div>
      <Outlet />
    </>
  )
}
