import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'

import { PublicLayout } from '@/components/layout/public-layout'
import { CopyDeterrent } from '@/components/copy-deterrent'
import { RequireAuth } from '@/components/portal/require-auth'
import { ScrollToTop } from '@/components/layout/scroll-to-top'
import {
  RouteErrorBoundary,
  RouteLoadFailure,
  RouteLoadingFallback,
} from '@/components/route-load-state'

const AboutPage = lazy(() =>
  import('@/pages/about').then((module) => ({ default: module.AboutPage })),
)
const RequireAdmin = lazy(() =>
  import('@/components/admin/require-admin').then((module) => ({
    default: module.RequireAdmin,
  })),
)
const AdminPage = lazy(() =>
  import('@/pages/admin').then((module) => ({ default: module.AdminPage })),
)
const AdminLoginPage = lazy(() =>
  import('@/pages/portal-login').then((module) => ({
    default: () => <module.PortalLoginPage adminOnly />,
  })),
)
const BlogPage = lazy(() =>
  import('@/pages/blog').then((module) => ({ default: module.BlogPage })),
)
const HomePage = lazy(() =>
  import('@/pages/home').then((module) => ({ default: module.HomePage })),
)
const LegalPage = lazy(() =>
  import('@/pages/legal').then((module) => ({ default: module.LegalPage })),
)
const NotFoundPage = lazy(() =>
  import('@/pages/not-found').then((module) => ({ default: module.NotFoundPage })),
)
const PortfolioPage = lazy(() =>
  import('@/pages/portfolio').then((module) => ({ default: module.PortfolioPage })),
)
const PortalDashboardPage = lazy(() =>
  import('@/pages/portal-dashboard').then((module) => ({
    default: module.PortalDashboardPage,
  })),
)
const PortalLoginPage = lazy(() =>
  import('@/pages/portal-login').then((module) => ({
    default: module.PortalLoginPage,
  })),
)
const PortalNewRequestPage = lazy(() =>
  import('@/pages/portal-new-request').then((module) => ({
    default: module.PortalNewRequestPage,
  })),
)
const PortalProjectPage = lazy(() =>
  import('@/pages/portal-project').then((module) => ({
    default: module.PortalProjectPage,
  })),
)
const PortalResetPasswordPage = lazy(() =>
  import('@/pages/portal-reset-password').then((module) => ({
    default: module.PortalResetPasswordPage,
  })),
)
const StartPage = lazy(() =>
  import('@/pages/start').then((module) => ({ default: module.StartPage })),
)
const ProcessPage = lazy(() =>
  import('@/pages/process').then((module) => ({ default: module.ProcessPage })),
)
const ServicesPage = lazy(() =>
  import('@/pages/services').then((module) => ({ default: module.ServicesPage })),
)

export default function App() {
  const { pathname } = useLocation()

  return (
    <>
      <CopyDeterrent />
      <ScrollToTop />
      <RouteErrorBoundary key={pathname} fallback={<RouteLoadFailure />}>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route index element={<HomePage />} />
              <Route path="services" element={<ServicesPage />} />
              <Route path="portfolio" element={<PortfolioPage />} />
              <Route path="portfolio/:slug" element={<PortfolioPage />} />
              <Route path="process" element={<ProcessPage />} />
              <Route path="start" element={<StartPage />} />
              <Route path="pricing" element={<LegacyStartRedirect />} />
              <Route path="about" element={<AboutPage />} />
              <Route path="blog" element={<BlogPage />} />
              <Route path="blog/:slug" element={<BlogPage />} />
              <Route path="contact" element={<LegacyStartRedirect />} />
              <Route path="start-project" element={<LegacyStartRedirect />} />
              <Route path="privacy" element={<LegalPage document="privacy" />} />
              <Route path="terms" element={<LegalPage document="terms" />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
            <Route path="portal/login" element={<PortalLoginPage />} />
            <Route path="admin/login" element={<AdminLoginPage />} />
            <Route
              path="portal/reset-password"
              element={<PortalResetPasswordPage />}
            />
            <Route
              path="admin"
              element={
                <RequireAdmin>
                  <AdminPage />
                </RequireAdmin>
              }
            />
            <Route
              path="portal"
              element={
                <RequireAuth>
                  <PortalDashboardPage />
                </RequireAuth>
              }
            />
            <Route
              path="portal/projects/:projectId"
              element={
                <RequireAuth>
                  <PortalProjectPage />
                </RequireAuth>
              }
            />
            <Route
              path="portal/new-request"
              element={
                <RequireAuth>
                  <PortalNewRequestPage />
                </RequireAuth>
              }
            />
          </Routes>
        </Suspense>
      </RouteErrorBoundary>
    </>
  )
}

function LegacyStartRedirect() {
  const location = useLocation()
  return (
    <Navigate
      to={{
        pathname: '/start',
        search: location.search,
        hash: location.hash,
      }}
      replace
    />
  )
}
