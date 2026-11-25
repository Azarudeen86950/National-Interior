import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

import AboutPage from '@/public/pages/AboutPage'
import ContactPage from '@/public/pages/ContactPage'
import HomePage from '@/public/pages/HomePage'
import NotFoundPage from '@/public/pages/NotFoundPage'
import LegalPage from '@/public/pages/LegalPage'
import ProjectDetailPage from '@/public/pages/ProjectDetailPage'
import ProjectsPage from '@/public/pages/ProjectsPage'
import ServiceDetailPage from '@/public/pages/ServiceDetailPage'
import ServicesPage from '@/public/pages/ServicesPage'
import PublicLayout from '@/public/PublicLayout'

// The admin panel is a separate bundle, loaded only when someone opens /admin.
const AdminApp = lazy(() => import('@/admin/AdminApp'))

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } },
})

createRoot(document.getElementById('root')).render(
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <Routes>
        <Route
          path="/admin/*"
          element={
            <Suspense fallback={<div style={{ minHeight: '100vh', background: '#F6F1EA' }} />}>
              <AdminApp />
            </Suspense>
          }
        />
        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="services" element={<ServicesPage />} />
          <Route path="services/:slug" element={<ServiceDetailPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:slug" element={<ProjectDetailPage />} />
          {/* These used to be separate pages; their content now lives inside Services and Projects. */}
          <Route path="materials" element={<Navigate to={{ pathname: '/services', hash: '#materials' }} replace />} />
          <Route path="process" element={<Navigate to={{ pathname: '/services', hash: '#process' }} replace />} />
          <Route path="contact" element={<ContactPage />} />
          <Route path="privacy-policy" element={<LegalPage key="privacy" slug="privacy-policy" />} />
          <Route path="terms-and-conditions" element={<LegalPage key="terms" slug="terms-and-conditions" />} />
          <Route path="privacy" element={<Navigate to="/privacy-policy" replace />} />
          <Route path="terms" element={<Navigate to="/terms-and-conditions" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </QueryClientProvider>,
)
