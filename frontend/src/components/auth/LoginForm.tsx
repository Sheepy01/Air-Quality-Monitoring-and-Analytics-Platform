import { useState } from 'react'
import axios from 'axios'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, Loader2, Lock, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { apiErrorMessage } from '@/services/api'
import { useAuthStore, type SessionUser } from '@/store/authStore'

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Enter your username'),
  password: z.string().min(1, 'Enter your password'),
})

type LoginFormData = z.infer<typeof loginSchema>

function minutes(seconds: number) {
  const m = Math.max(1, Math.ceil(seconds / 60))
  return `${m} minute${m === 1 ? '' : 's'}`
}

/** Plain-language reason a sign-in failed; never says which of username or password was wrong */
function signInError(err: unknown): string {
  if (axios.isAxiosError(err) && err.response) {
    const data = err.response.data as { code?: string; retry_after?: number } | undefined
    if (err.response.status === 429) {
      return data?.retry_after
        ? `Too many unsuccessful attempts. Sign-in is paused for ${minutes(data.retry_after)}.`
        : 'Too many unsuccessful attempts. Please wait a few minutes and try again.'
    }
    if (err.response.status === 401 || data?.code === 'invalid_credentials') {
      return 'Incorrect username or password, or the account is not active.'
    }
  }
  return apiErrorMessage(err, 'Sign-in failed. Please try again.')
}

export function LoginForm({ onSignedIn }: { onSignedIn: (user: SessionUser) => void }) {
  const signIn = useAuthStore((s) => s.signIn)
  const [error, setError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    resetField,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({ resolver: zodResolver(loginSchema) })

  const onSubmit = async ({ username, password }: LoginFormData) => {
    setError(null)
    try {
      const user = await signIn(username, password)
      onSignedIn(user)
    } catch (err) {
      setError(signInError(err))
      resetField('password')
      setFocus('password')
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-2">
        <Label htmlFor="username">Username</Label>
        <div className="relative">
          <User className="absolute left-3 top-3 h-4 w-4 text-neutral-400" aria-hidden />
          <Input
            id="username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            className="h-10 rounded-xl pl-9"
            aria-invalid={Boolean(errors.username)}
            {...register('username')}
          />
        </div>
        {errors.username && <p className="text-[13px] text-red-600 dark:text-red-400">{errors.username.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <div className="relative">
          <Lock className="absolute left-3 top-3 h-4 w-4 text-neutral-400" aria-hidden />
          <Input
            id="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            className="h-10 rounded-xl pl-9 pr-10"
            aria-invalid={Boolean(errors.password)}
            {...register('password')}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 dark:hover:bg-white/[0.06] dark:hover:text-neutral-200"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
          >
            {showPassword ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
          </button>
        </div>
        {errors.password && <p className="text-[13px] text-red-600 dark:text-red-400">{errors.password.message}</p>}
      </div>

      <Button
        type="submit"
        className="h-10 w-full rounded-xl bg-forest-700 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] transition-colors hover:bg-forest-800 dark:bg-mint-300 dark:text-forest-950 dark:hover:bg-mint-200"
        disabled={isSubmitting}
      >
        {isSubmitting ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
            Signing in…
          </>
        ) : (
          'Sign in'
        )}
      </Button>
    </form>
  )
}
