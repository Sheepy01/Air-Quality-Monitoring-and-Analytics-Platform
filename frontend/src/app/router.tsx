import { lazy } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { ROUTES } from './config'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import MainLayout from '@/components/layout/MainLayout'
import { LandingPage } from '@/pages/LandingPage'
import { LoginPage } from '@/pages/LoginPage'
import { RegisterPage } from '@/pages/RegisterPage'
import { NotFoundPage } from '@/pages/NotFoundPage'

// Analytics pages pull in ECharts / Leaflet: load them on demand
const DashboardPage = lazy(() => import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const AqiAnalyticsPage = lazy(() => import('@/pages/AqiAnalyticsPage').then((m) => ({ default: m.AqiAnalyticsPage })))
const PollutantsPage = lazy(() => import('@/pages/PollutantsPage').then((m) => ({ default: m.PollutantsPage })))
const HealthPage = lazy(() => import('@/pages/HealthPage').then((m) => ({ default: m.HealthPage })))
const MapPage = lazy(() => import('@/pages/MapPage').then((m) => ({ default: m.MapPage })))
const ExportPage = lazy(() => import('@/pages/ExportPage').then((m) => ({ default: m.ExportPage })))

export function AppRouter() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path={ROUTES.HOME} element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Protected Routes with MainLayout */}
      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route path={ROUTES.DASHBOARD} element={<DashboardPage />} />
          <Route path={ROUTES.AQI} element={<AqiAnalyticsPage />} />
          <Route path={ROUTES.POLLUTANTS} element={<PollutantsPage />} />
          <Route path={ROUTES.HEALTH} element={<HealthPage />} />
          <Route path={ROUTES.MAP} element={<MapPage />} />
          <Route path={ROUTES.EXPORT} element={<ExportPage />} />
          <Route path="/analytics" element={<Navigate to={ROUTES.AQI} replace />} />
        </Route>
      </Route>

      {/* 404 */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
