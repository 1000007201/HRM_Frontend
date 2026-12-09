import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, Lock } from 'lucide-react'
import { AuthLayout } from '../../components/auth/AuthLayout'
import { Button } from '../../components/ui/Button'
import { FormInput } from '../../components/ui/FormInput'
import { authClient } from '../../lib/auth-client'
import { MAX_PASSWORD_LENGTH, resetPasswordSchema, type ResetPasswordFormValues } from '../../features/auth/validation'

type SubmitStatus = 'idle' | 'rateLimited' | 'invalidToken' | 'networkError'

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const tokenError = searchParams.get('error')
  const navigate = useNavigate()

  const [status, setStatus] = useState<SubmitStatus>(tokenError === 'INVALID_TOKEN' ? 'invalidToken' : 'idle')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({ resolver: zodResolver(resetPasswordSchema) })
  const newPassword = watch('newPassword') ?? ''

  if (!token && status !== 'invalidToken') {
    return <Navigate to="/forgot-password" replace />
  }

  async function onSubmit(values: ResetPasswordFormValues) {
    try {
      const { error } = await authClient.resetPassword({ newPassword: values.newPassword, token: token! })
      if (!error) {
        navigate('/login', {
          replace: true,
          state: { message: 'Your password has been reset. Please sign in again.' },
        })
      } else if (error.status === 429) {
        setStatus('rateLimited')
      } else {
        setStatus('invalidToken')
      }
    } catch {
      setStatus('networkError')
    }
  }

  if (status === 'invalidToken') {
    return (
      <AuthLayout headline="Almost there — pick a new password.">
        <h1 className="text-2xl font-bold text-ink">Link expired</h1>
        <p className="mt-2 text-sm text-muted">This reset link is invalid or has expired.</p>
        <Link to="/forgot-password" className="mt-6 block text-center text-sm font-medium text-primary hover:text-primary-hover">
          Request a new link
        </Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout headline="Almost there — pick a new password.">
      <h1 className="text-2xl font-bold text-ink">Reset password</h1>
      <p className="mb-8 mt-1 text-sm text-muted">Choose a new password for your account.</p>

      {status === 'rateLimited' && (
        <p className="mb-4 rounded-lg border border-warning bg-warning-bg px-3 py-2.5 text-sm text-ink-2">
          Too many attempts. Please wait a moment and try again.
        </p>
      )}
      {status === 'networkError' && (
        <p className="mb-4 rounded-lg border border-error bg-error-bg px-3 py-2.5 text-sm text-error">
          Could not reach the server. Check your connection and try again.
        </p>
      )}

      <form onSubmit={handleSubmit(onSubmit)}>
        <FormInput
          id="newPassword"
          label="New password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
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
          errorMessage={errors.newPassword?.message}
          {...register('newPassword')}
        />
        <p className="-mt-3 mb-4 text-xs text-muted">
          {newPassword.length}/{MAX_PASSWORD_LENGTH} characters
        </p>
        <FormInput
          id="confirmPassword"
          label="Confirm password"
          type={showConfirm ? 'text' : 'password'}
          autoComplete="new-password"
          className="h-11 bg-panel"
          disabled={isSubmitting}
          icon={<Lock className="h-4 w-4" />}
          rightElement={
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setShowConfirm((s) => !s)}
              className="text-muted hover:text-ink-2"
              aria-label={showConfirm ? 'Hide password' : 'Show password'}
            >
              {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
          errorMessage={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Button type="submit" isLoading={isSubmitting} className="h-11">
          Reset password
        </Button>
      </form>
    </AuthLayout>
  )
}
