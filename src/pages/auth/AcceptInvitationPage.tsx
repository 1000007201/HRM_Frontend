import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router-dom'
import { Eye, EyeOff, Lock, Mail, User } from 'lucide-react'
import { AuthLayout } from '../../components/auth/AuthLayout'
import { Button } from '../../components/ui/Button'
import { FormInput } from '../../components/ui/FormInput'
import { authClient } from '../../lib/auth-client'
import { MAX_PASSWORD_LENGTH, acceptInvitationSchema, type AcceptInvitationFormValues } from '../../features/auth/validation'
import { Spinner } from '../../components/ui/Spinner'

export function AcceptInvitationPage() {
  const { invitationId } = useParams<{ invitationId: string }>()
  const navigate = useNavigate()
  const { data: session, isPending: isSessionLoading } = authClient.useSession()

  const [errorMessage, setErrorMessage] = useState('')
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false)
  const [isAccepting, setIsAccepting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<AcceptInvitationFormValues>({ resolver: zodResolver(acceptInvitationSchema) })
  const password = watch('password') ?? ''

  async function acceptAndRedirect() {
    const { error } = await authClient.organization.acceptInvitation({ invitationId: invitationId! })
    if (error) {
      setErrorMessage(error.message ?? 'Could not accept the invitation. Please try again.')
      return
    }
    navigate('/dashboard', { replace: true })
  }

  async function handleAcceptAsSignedInUser() {
    setErrorMessage('')
    setIsAccepting(true)
    try {
      await acceptAndRedirect()
    } finally {
      setIsAccepting(false)
    }
  }

  async function onCreateAccountSubmit(values: AcceptInvitationFormValues) {
    setErrorMessage('')
    setNeedsEmailVerification(false)
    try {
      const { data, error } = await authClient.signUp.email({
        name: values.fullName,
        email: values.email,
        password: values.password,
      })
      if (error) {
        setErrorMessage(error.message ?? 'Could not create your account. Please try again.')
        return
      }
      if (!data.token) {
        setNeedsEmailVerification(true)
        return
      }
      await acceptAndRedirect()
    } catch {
      setErrorMessage('Could not reach the server. Check your connection and try again.')
    }
  }

  if (!invitationId) {
    return (
      <AuthLayout headline="Your team is waiting.">
        <h1 className="text-2xl font-bold text-ink">Invitation not found</h1>
        <p className="mt-2 text-sm text-muted">This invitation link is missing its invitation ID.</p>
      </AuthLayout>
    )
  }

  if (isSessionLoading) {
    return (
      <AuthLayout headline="Your team is waiting.">
        <div className="flex justify-center py-4">
          <Spinner />
        </div>
      </AuthLayout>
    )
  }

  if (needsEmailVerification) {
    return (
      <AuthLayout headline="Your team is waiting.">
        <h1 className="text-2xl font-bold text-ink">Verify your email</h1>
        <p className="mt-2 text-sm text-muted">
          Check your inbox for a verification link, then open this invitation link again to finish joining.
        </p>
      </AuthLayout>
    )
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
    <AuthLayout headline="Your team is waiting.">
      <h1 className="text-2xl font-bold text-ink">Join your organization</h1>

      {errorMessage && (
        <p className="mb-4 mt-4 rounded-lg border border-error bg-error-bg px-3 py-2.5 text-sm text-error">
          {errorMessage}
        </p>
      )}

      {session ? (
        <>
          <p className="mb-6 mt-2 text-sm text-muted">Signed in as {session.user.email}.</p>
          <Button onClick={handleAcceptAsSignedInUser} isLoading={isAccepting} className="h-11">
            Accept invitation
          </Button>
        </>
      ) : (
        <>
          <p className="mb-8 mt-1 text-sm text-muted">
            Create your account using the email address this invitation was sent to.
          </p>
          <form onSubmit={handleSubmit(onCreateAccountSubmit)}>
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
              id="fullName"
              label="Your full name"
              autoComplete="name"
              className="h-11 bg-panel"
              disabled={isSubmitting}
              icon={<User className="h-4 w-4" />}
              errorMessage={errors.fullName?.message}
              {...register('fullName')}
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
              Create account and join
            </Button>
          </form>
        </>
      )}
    </AuthLayout>
  )
}
