import '@/styles/admin.css'

import { Navigate, Route, Routes } from 'react-router-dom'

import { AuthProvider, RequireAuth } from '@/shared/auth/AuthContext'

import AdminLayout from './AdminLayout'
import { ToastProvider } from './components/ui'
import DashboardPage from './pages/DashboardPage'
import FollowUpsPage from './pages/FollowUpsPage'
import LeadDetailPage from './pages/LeadDetailPage'
import LeadsPage from './pages/LeadsPage'
import LoginPage from './pages/LoginPage'
import ProfilePage from './pages/ProfilePage'
import QuotationEditor from './quotes/QuotationEditor'
import QuotationsPage from './quotes/QuotationsPage'
import UsersPage from './pages/UsersPage'
import { CmsPage } from './website/CmsPage'
import { CMS } from './website/config'
import SettingsPage from './website/SettingsPage'
import WebsiteLayout from './website/WebsiteLayout'

const CONTENT = ['OWNER', 'MANAGER']

export default function AdminApp() {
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
              <Route path="enquiries" element={<LeadsPage />} />
              <Route path="enquiries/:id" element={<LeadDetailPage />} />
              <Route path="follow-ups" element={<FollowUpsPage />} />
              <Route path="enquiries/:id/quotations/new" element={<QuotationEditor />} />
              <Route path="quotations" element={<QuotationsPage />} />
              <Route path="quotations/:qid" element={<QuotationEditor />} />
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
