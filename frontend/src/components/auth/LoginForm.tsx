// src/components/auth/LoginForm.tsx
import { useState } from 'react'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Loader2, User, Lock } from 'lucide-react'
import { api } from '@/services/api'
import { authUtils } from '@/lib/utils/auth'

const loginSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
})

type LoginFormData = z.infer<typeof loginSchema>

interface LoginFormProps {
  onSuccess?: () => void
}

export function LoginForm({ onSuccess }: LoginFormProps) {
  const navigate = useNavigate()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true)
    setError(null)
    
    try {
      const response = await api.post('/auth/login/', {
        username: data.username,
        password: data.password,
      })
      
      const { access, refresh } = response.data
      authUtils.setTokens(access, refresh)
      
      onSuccess?.()
      navigate('/dashboard', { replace: true })
    } catch (err) {
      const data = axios.isAxiosError(err) ? (err.response?.data as { detail?: string; message?: string } | undefined) : undefined
      setError(data?.detail || data?.message || 'Invalid username or password')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      
      <div className="space-y-2">
        <Label htmlFor="username">Username</Label>
        <div className="relative">
          <User className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
          <Input
            id="username"
            type="text"
            placeholder="johndoe"
            className="h-10 rounded-xl pl-9"
            {...register('username')}
          />
        </div>
        {errors.username && (
          <p className="text-[13px] text-red-600 dark:text-red-400">{errors.username.message}</p>
        )}
      </div>
      
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <div className="relative">
          <Lock className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
          <Input
            id="password"
            type="password"
            placeholder="••••••••"
            className="h-10 rounded-xl pl-9"
            {...register('password')}
          />
        </div>
        {errors.password && (
          <p className="text-[13px] text-red-600 dark:text-red-400">{errors.password.message}</p>
        )}
      </div>
      
      <Button
        type="submit"
        className="h-10 w-full rounded-xl bg-forest-700 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] transition-colors hover:bg-forest-800 dark:bg-mint-300 dark:text-forest-950 dark:hover:bg-mint-200"
        disabled={isLoading}
      >
        {isLoading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Signing in…
          </>
        ) : (
          'Sign in'
        )}
      </Button>
    </form>
  )
}