// src/pages/LoginPage.tsx
import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthCard, AuthDivider } from '@/components/auth/AuthCard'
import { AuthShell } from '@/components/auth/AuthShell'
import { LoginForm } from '@/components/auth/LoginForm'
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton'
import { authUtils } from '@/lib/utils/auth'

export function LoginPage() {
  const navigate = useNavigate()

  useEffect(() => {
    if (authUtils.isAuthenticated()) {
      navigate('/dashboard', { replace: true })
    }
  }, [navigate])

  return (
    <AuthShell
      eyebrow="Research & analytics"
      heading="Measured air quality across Bihar"
      intro="Sign in to explore AQI and pollutant trends, seasonal patterns, health-category exposure and station comparisons, all computed from the daily monitoring record."
    >
      <AuthCard title="Welcome back" description="Sign in to open the analytics dashboard.">
        <LoginForm />
        <AuthDivider />
        <GoogleAuthButton />
        <p className="mt-6 text-center text-sm text-neutral-600 dark:text-neutral-400">
          Don't have an account?{' '}
          <Link
            to="/register"
            className="font-medium text-forest-700 underline-offset-4 hover:underline dark:text-forest-300"
          >
            Create one
          </Link>
        </p>
      </AuthCard>
    </AuthShell>
  )
}
