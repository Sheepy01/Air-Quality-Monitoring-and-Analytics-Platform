import { lazy } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { ROUTES } from './config'
import { RequireAuth, RequirePermission } from '@/components/auth/RequireAuth'
import MainLayout from '@/components/layout/MainLayout'
import { LandingPage } from '@/pages/LandingPage'
import { LoginPage } from '@/pages/LoginPage'
import { NotFoundPage } from '@/pages/NotFoundPage'

// Analytics pages pull in ECharts / Leaflet: load them on demand
const DashboardPage = lazy(() => import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const AqiAnalyticsPage = lazy(() => import('@/pages/AqiAnalyticsPage').then((m) => ({ default: m.AqiAnalyticsPage })))
const PollutantsPage = lazy(() => import('@/pages/PollutantsPage').then((m) => ({ default: m.PollutantsPage })))
const HealthPage = lazy(() => import('@/pages/HealthPage').then((m) => ({ default: m.HealthPage })))
const MapPage = lazy(() => import('@/pages/MapPage').then((m) => ({ default: m.MapPage })))
const ExportPage = lazy(() => import('@/pages/ExportPage').then((m) => ({ default: m.ExportPage })))
const UsersPage = lazy(() => import('@/pages/UsersPage').then((m) => ({ default: m.UsersPage })))
const AccountPage = lazy(() => import('@/pages/AccountPage').then((m) => ({ default: m.AccountPage })))

export function AppRouter() {
  return (
    <Routes>
      {/* Public */}
      <Route path={ROUTES.HOME} element={<LandingPage />} />
      <Route path={ROUTES.LOGIN} element={<LoginPage />} />
      {/* No self-registration: accounts are issued by an administrator */}
      <Route path="/register" element={<Navigate to={ROUTES.LOGIN} replace />} />

      {/* Signed in; each page also checks the capability it needs */}
      <Route element={<RequireAuth />}>
        <Route element={<MainLayout />}>
          <Route path={ROUTES.DASHBOARD} element={<DashboardPage />} />
          <Route path={ROUTES.AQI} element={<AqiAnalyticsPage />} />
          <Route path={ROUTES.POLLUTANTS} element={<PollutantsPage />} />
          <Route path={ROUTES.HEALTH} element={<HealthPage />} />
          <Route path={ROUTES.MAP} element={<MapPage />} />
          <Route
            path={ROUTES.EXPORT}
            element={
              <RequirePermission capability="export_data">
                <ExportPage />
              </RequirePermission>
            }
          />
          <Route
            path={ROUTES.USERS}
            element={
              <RequirePermission capability="manage_users">
                <UsersPage />
              </RequirePermission>
            }
          />
          <Route path={ROUTES.ACCOUNT} element={<AccountPage />} />
          <Route path="/analytics" element={<Navigate to={ROUTES.AQI} replace />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
