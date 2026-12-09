import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { Building2, Eye, EyeOff, Lock, Mail, User } from 'lucide-react'
import { AuthLayout } from '../../components/auth/AuthLayout'
import { Button } from '../../components/ui/Button'
import { FormInput } from '../../components/ui/FormInput'
import { API_BASE_URL, authClient } from '../../lib/auth-client'
import { MAX_PASSWORD_LENGTH, registerCompanySchema, type RegisterCompanyFormValues } from '../../features/auth/validation'

export function RegisterCompanyPage() {
  const navigate = useNavigate()
  const [errorMessage, setErrorMessage] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterCompanyFormValues>({ resolver: zodResolver(registerCompanySchema) })
  const password = watch('password') ?? ''

  async function onSubmit(values: RegisterCompanyFormValues) {
    setErrorMessage('')
    try {
      const response = await fetch(`${API_BASE_URL}/register-company`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Registration-Secret': import.meta.env.VITE_REGISTRATION_SECRET ?? '',
        },
        body: JSON.stringify({
          companyName: values.companyName,
          fullName: values.fullName,
          email: values.email,
          password: values.password,
        }),
      })
      if (response.ok) {
        await authClient.getSession()
        navigate('/dashboard', { replace: true })
        return
      }
      const body: { error?: { message?: string } } | null = await response.json().catch(() => null)
      setErrorMessage(
        response.status === 429
          ? 'Too many attempts. Please wait a moment and try again.'
          : (body?.error?.message ?? 'Could not register your company. Please try again.'),
      )
    } catch {
      setErrorMessage('Could not reach the server. Check your connection and try again.')
    }
  }

  const eyeToggle = (show: boolean, toggle: (fn: (s: boolean) => boolean) => void) => (
    <button
      type="button"
      tabIndex={-1}
      onClick={() => toggle((s) => !s)}
      className="text-muted hover:text-ink-2"
      aria-label={show ? 'Hide password' : 'Show password'}
    >
      {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </button>
  )

  return (
    <AuthLayout headline="Start managing your team today.">
      <h1 className="text-2xl font-bold text-ink">Register your company</h1>
      <p className="mb-8 mt-1 text-sm text-muted">Set up your organization on HRM Portal.</p>

      {errorMessage && (
        <p className="mb-4 rounded-lg border border-error bg-error-bg px-3 py-2.5 text-sm text-error">
          {errorMessage}
        </p>
      )}

      <form onSubmit={handleSubmit(onSubmit)}>
        <FormInput
          id="companyName"
          label="Company name"
          autoComplete="organization"
          placeholder="Acme Pvt. Ltd."
          className="h-11 bg-panel"
          disabled={isSubmitting}
          icon={<Building2 className="h-4 w-4" />}
          errorMessage={errors.companyName?.message}
          {...register('companyName')}
        />
        <FormInput
          id="fullName"
          label="Your full name"
          autoComplete="name"
          placeholder="Rahul Sharma"
          className="h-11 bg-panel"
          disabled={isSubmitting}
          icon={<User className="h-4 w-4" />}
          errorMessage={errors.fullName?.message}
          {...register('fullName')}
        />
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
          autoComplete="new-password"
          className="h-11 bg-panel"
          disabled={isSubmitting}
          icon={<Lock className="h-4 w-4" />}
          rightElement={eyeToggle(showPassword, setShowPassword)}
          errorMessage={errors.password?.message}
          {...register('password')}
        />
        <p className="-mt-3 mb-4 text-xs text-muted">
          {password.length}/{MAX_PASSWORD_LENGTH} characters
        </p>
        <FormInput
          id="confirmPassword"
          label="Confirm password"
          type={showConfirm ? 'text' : 'password'}
          autoComplete="new-password"
          className="h-11 bg-panel"
          disabled={isSubmitting}
          icon={<Lock className="h-4 w-4" />}
          rightElement={eyeToggle(showConfirm, setShowConfirm)}
          errorMessage={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Button type="submit" isLoading={isSubmitting} className="h-11">
          Create company
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-primary hover:text-primary-hover">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  )
}
