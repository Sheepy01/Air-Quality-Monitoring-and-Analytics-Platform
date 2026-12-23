// src/pages/RegisterPage.tsx
import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthCard, AuthDivider } from '@/components/auth/AuthCard'
import { AuthShell } from '@/components/auth/AuthShell'
import { RegisterForm } from '@/components/auth/RegisterForm'
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton'
import { authUtils } from '@/lib/utils/auth'

export function RegisterPage() {
  const navigate = useNavigate()

  useEffect(() => {
    if (authUtils.isAuthenticated()) {
      navigate('/dashboard', { replace: true })
    }
  }, [navigate])

  return (
    <AuthShell
      eyebrow="Free account"
      heading="Start exploring the monitoring record"
      intro="An account opens the analytics dashboard built on CPCB daily station data for Bihar."
      points={[
        'Six connected views that share one set of filters',
        'Filtered daily station records as CSV, with units',
        'AirBot answers questions from the same monitoring data',
      ]}
    >
      <AuthCard title="Create an account" description="Choose a username and password, or continue with Google.">
        <RegisterForm />
        <AuthDivider />
        <GoogleAuthButton />
        <p className="mt-6 text-center text-sm text-neutral-600 dark:text-neutral-400">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-medium text-forest-700 underline-offset-4 hover:underline dark:text-forest-300"
          >
            Sign in
          </Link>
        </p>
      </AuthCard>
    </AuthShell>
  )
}
