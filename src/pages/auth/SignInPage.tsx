import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useLocation } from 'react-router-dom'
import { Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { AuthLayout } from '../../components/auth/AuthLayout'
import { Button } from '../../components/ui/Button'
import { FormInput } from '../../components/ui/FormInput'
import { authClient } from '../../lib/auth-client'
import { signInSchema, type SignInFormValues } from '../../features/auth/validation'

export function SignInPage() {
  const location = useLocation()
  const redirectMessage = (location.state as { message?: string } | null)?.message

  const [errorMessage, setErrorMessage] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInFormValues>({ resolver: zodResolver(signInSchema), defaultValues: { rememberMe: true } })

  async function onSubmit(values: SignInFormValues) {
    setErrorMessage('')
    try {
      const { error } = await authClient.signIn.email({
        email: values.email,
        password: values.password,
        rememberMe: values.rememberMe,
      })
      if (error) {
        setErrorMessage(
          error.status === 429
            ? 'Too many attempts. Please wait a moment and try again.'
            : (error.message ?? 'Incorrect email or password.'),
        )
      }
    } catch {
      setErrorMessage('Could not reach the server. Check your connection and try again.')
    }
  }

  return (
    <AuthLayout>
      <h1 className="text-2xl font-bold text-ink">Welcome back</h1>
      <p className="mb-8 mt-1 text-sm text-muted">Sign in to your workspace</p>

      {redirectMessage && !errorMessage && (
        <p className="mb-4 rounded-lg border border-success bg-success-bg px-3 py-2.5 text-sm text-ink-2">
          {redirectMessage}
        </p>
      )}
      {errorMessage && (
        <p className="mb-4 rounded-lg border border-error bg-error-bg px-3 py-2.5 text-sm text-error">
          {errorMessage}
        </p>
      )}

      <form onSubmit={handleSubmit(onSubmit)}>
        <FormInput
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          className="h-11 bg-panel"
          disabled={isSubmitting}
          icon={<Mail className="h-4 w-4" />}
          errorMessage={errors.email?.message}
          {...register('email')}
        />
        <FormInput
          id="password"
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="Enter your password"
          className="h-11 bg-panel"
          disabled={isSubmitting}
          icon={<Lock className="h-4 w-4" />}
          rightElement={
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setShowPassword((s) => !s)}
              className="text-muted hover:text-ink-2"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
          errorMessage={errors.password?.message}
          {...register('password')}
        />

        <div className="mb-6 flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm text-ink-2">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-border text-primary accent-primary focus:ring-accent/20"
              {...register('rememberMe')}
            />
            Remember me
          </label>
          <Link to="/forgot-password" className="text-sm font-medium text-primary hover:text-primary-hover">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" isLoading={isSubmitting} className="h-11">
          Sign in
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        New company?{' '}
        <Link to="/register-company" className="font-medium text-primary hover:text-primary-hover">
          Register your organization
        </Link>
      </p>
    </AuthLayout>
  )
}
