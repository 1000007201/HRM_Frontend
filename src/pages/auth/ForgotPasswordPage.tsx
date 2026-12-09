import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { Mail } from 'lucide-react'
import { AuthLayout } from '../../components/auth/AuthLayout'
import { Button } from '../../components/ui/Button'
import { FormInput } from '../../components/ui/FormInput'
import { authClient } from '../../lib/auth-client'
import { forgotPasswordSchema, type ForgotPasswordFormValues } from '../../features/auth/validation'

type SubmitStatus = 'idle' | 'success' | 'rateLimited' | 'networkError'

export function ForgotPasswordPage() {
  const [status, setStatus] = useState<SubmitStatus>('idle')
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({ resolver: zodResolver(forgotPasswordSchema) })

  async function onSubmit(values: ForgotPasswordFormValues) {
    try {
      const { error } = await authClient.requestPasswordReset({
        email: values.email,
        redirectTo: `${window.location.origin}/reset-password`,
      })
      setStatus(error?.status === 429 ? 'rateLimited' : 'success')
    } catch {
      setStatus('networkError')
    }
  }

  if (status === 'success') {
    return (
      <AuthLayout headline="We'll get you back in.">
        <h1 className="text-2xl font-bold text-ink">Check your email</h1>
        <p className="mt-2 text-sm text-muted">
          If an account with that email exists, we've sent a reset link.
        </p>
        <Link to="/login" className="mt-6 block text-center text-sm font-medium text-primary hover:text-primary-hover">
          Back to sign in
        </Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout headline="We'll get you back in.">
      <h1 className="text-2xl font-bold text-ink">Forgot password</h1>
      <p className="mb-8 mt-1 text-sm text-muted">
        Enter your email and we'll send you a link to reset your password.
      </p>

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
        <Button type="submit" isLoading={isSubmitting} className="h-11">
          Send reset link
        </Button>
      </form>

      <Link to="/login" className="mt-6 block text-center text-sm font-medium text-primary hover:text-primary-hover">
        Back to sign in
      </Link>
    </AuthLayout>
  )
}
