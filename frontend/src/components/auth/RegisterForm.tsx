// src/components/auth/RegisterForm.tsx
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
import { Loader2, User, Mail, Lock } from 'lucide-react'
import { api } from '@/services/api'

const registerSchema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
})

type RegisterFormData = z.infer<typeof registerSchema>

export function RegisterForm() {
  const navigate = useNavigate()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  })

  const onSubmit = async (data: RegisterFormData) => {
    setIsLoading(true)
    setError(null)
    
    try {
      await api.post('/auth/register/', {
        username: data.username,
        email: data.email,
        password: data.password,
      })
      
      setSuccess(true)
      setTimeout(() => {
        navigate('/login')
      }, 2000)
    } catch (err) {
      const data = axios.isAxiosError(err) ? (err.response?.data as Record<string, unknown> | undefined) : undefined
      if (data && typeof data === 'object' && Object.keys(data).length) {
        const firstError = Object.values(data)[0]
        setError(String(Array.isArray(firstError) ? firstError[0] : firstError))
      } else {
        setError("Registration failed")
      }
    } finally {
      setIsLoading(false)
    }
  }

  if (success) {
    return (
      <Alert className="border-forest-500 bg-forest-50 text-forest-700">
        <AlertDescription>
          Registration successful! Redirecting to login...
        </AlertDescription>
      </Alert>
    )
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
        <Label htmlFor="email">Email</Label>
        <div className="relative">
          <Mail className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
          <Input
            id="email"
            type="email"
            placeholder="john@example.com"
            className="h-10 rounded-xl pl-9"
            {...register('email')}
          />
        </div>
        {errors.email && (
          <p className="text-[13px] text-red-600 dark:text-red-400">{errors.email.message}</p>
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
            Creating account…
          </>
        ) : (
          'Create account'
        )}
      </Button>
    </form>
  )
}