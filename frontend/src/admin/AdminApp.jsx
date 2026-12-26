import '@/styles/admin.css'

import { Navigate, Route, Routes, useParams } from 'react-router-dom'

import { AuthProvider, RequireAuth, useAuth } from '@/shared/auth/AuthContext'

import AdminLayout from './AdminLayout'
import { ToastProvider } from './components/ui'
import AnalyticsPage from './pages/AnalyticsPage'
import DashboardPage from './pages/DashboardPage'
import FollowUpsPage from './pages/FollowUpsPage'
import LeadDetailPage from './pages/LeadDetailPage'
import LeadsPage from './pages/LeadsPage'
import LoginPage from './pages/LoginPage'
import ProfilePage from './pages/ProfilePage'
import AccountsLayout from './accounts/AccountsLayout'
import AccountsSettings from './accounts/AccountsSettings'
import ExpensesPage from './accounts/ExpensesPage'
import InvoicesPage from './accounts/InvoicesPage'
import InvoiceView from './accounts/InvoiceView'
import LedgerPage from './accounts/LedgerPage'
import ReceiptsPage from './accounts/ReceiptsPage'
import ReportsPage from './accounts/ReportsPage'
import ClientsPage from './pages/ClientsPage'
import LeadsLayout from './pages/LeadsLayout'
import QuotationEditor from './quotes/QuotationEditor'
import QuotationsPage from './quotes/QuotationsPage'
import UsersPage from './pages/UsersPage'
import { CmsPage } from './website/CmsPage'
import { CMS } from './website/config'
import LegalPagesEditor from './website/LegalPagesEditor'
import SettingsPage from './website/SettingsPage'
import WebsiteLayout from './website/WebsiteLayout'

const CONTENT = ['OWNER', 'MANAGER']
const ACCOUNTS = ['OWNER', 'MANAGER']

function AccountsHome() {
  const { hasRole } = useAuth()
  return <Navigate to={hasRole(...ACCOUNTS) ? 'invoices' : 'quotations'} replace />
}
const OldLead = () => <Navigate to={`/admin/leads/${useParams().id}`} replace />
const OldQuote = () => <Navigate to={`/admin/accounts/quotations/${useParams().qid}`} replace />

// Inside another site's frame (for example the haizotech.com portfolio preview), the public pages can move to
// /admin without a new page load, so the server's "never frame" header for /admin is never fetched. Refuse here too.
function isFramed() {
  try {
    return window.self !== window.top
  } catch {
    return true
  }
}

function FramedNotice() {
  return (
    <div className="ad-framed" role="alert">
      <p>The staff area can only be opened in its own window.</p>
      <a href="/admin/login" target="_blank" rel="noopener noreferrer">
        Open the staff login in a new tab
      </a>
    </div>
  )
}

export default function AdminApp() {
  if (isFramed()) return <FramedNotice />
  return (
    <div className="ad">
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="login" element={<LoginPage />} />
            <Route
              element={
                <RequireAuth>
                  <AdminLayout />
                </RequireAuth>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route element={<LeadsLayout />}>
                <Route path="leads" element={<LeadsPage />} />
                <Route path="clients" element={<ClientsPage />} />
                <Route path="follow-ups" element={<FollowUpsPage />} />
              </Route>
              <Route path="leads/:id" element={<LeadDetailPage />} />
              <Route path="leads/:id/quotations/new" element={<QuotationEditor key="new-quote" />} />
              <Route path="accounts" element={<AccountsLayout />}>
                <Route index element={<AccountsHome />} />
                <Route path="quotations" element={<QuotationsPage />} />
                <Route path="invoices" element={<RequireAuth roles={ACCOUNTS}><InvoicesPage /></RequireAuth>} />
                <Route path="receipts" element={<RequireAuth roles={ACCOUNTS}><ReceiptsPage /></RequireAuth>} />
                <Route path="expenses" element={<RequireAuth roles={ACCOUNTS}><ExpensesPage /></RequireAuth>} />
                <Route path="ledger" element={<RequireAuth roles={ACCOUNTS}><LedgerPage /></RequireAuth>} />
                <Route path="reports" element={<RequireAuth roles={ACCOUNTS}><ReportsPage /></RequireAuth>} />
                <Route path="settings" element={<RequireAuth roles={ACCOUNTS}><AccountsSettings /></RequireAuth>} />
              </Route>
              <Route path="accounts/quotations/:qid" element={<QuotationEditor key="quote" />} />
              <Route path="accounts/invoices/new" element={<RequireAuth roles={ACCOUNTS}><QuotationEditor key="new-invoice" kind="invoice" /></RequireAuth>} />
              <Route path="accounts/invoices/:iid" element={<RequireAuth roles={ACCOUNTS}><InvoiceView /></RequireAuth>} />
              <Route path="accounts/invoices/:iid/edit" element={<RequireAuth roles={ACCOUNTS}><QuotationEditor key="invoice" kind="invoice" /></RequireAuth>} />
              {/* Old addresses (bookmarks, links in messages) */}
              <Route path="enquiries" element={<Navigate to="/admin/leads" replace />} />
              <Route path="enquiries/:id" element={<OldLead />} />
              <Route path="quotations" element={<Navigate to="/admin/accounts/quotations" replace />} />
              <Route path="quotations/:qid" element={<OldQuote />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route
                path="team"
                element={
                  <RequireAuth roles={['OWNER']}>
                    <UsersPage />
                  </RequireAuth>
                }
              />
              <Route
                path="website"
                element={
                  <RequireAuth roles={CONTENT}>
                    <WebsiteLayout />
                  </RequireAuth>
                }
              >
                <Route index element={<Navigate to="settings" replace />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="legal" element={<LegalPagesEditor />} />
                {Object.entries(CMS).map(([key, cfg]) => (
                  <Route key={key} path={key} element={<CmsPage key={key} cfg={cfg} />} />
                ))}
              </Route>
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Route>
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </div>
  )
}
