import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Clock, Calendar, FileCheck, Minus, Plus } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { LoadingState } from '../../components/ui/Spinner'
import { errorMessage } from '../../lib/apiClient'
import { useActiveMemberRole } from '../../lib/useActiveMemberRole'
import { useAttendanceSettings, useUpdateAttendanceSettings } from '../../features/attendance/hooks'
import { attendanceSettingsFormSchema, type AttendanceSettingsFormValues } from '../../features/attendance/validation'

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

function formatDuration(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  return m > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${h}h`
}

function DurationInput({
  label,
  hours,
  minutes,
  onStep,
  disabled,
}: {
  label: string
  hours: number
  minutes: number
  onStep: (deltaMinutes: number) => void
  disabled?: boolean
}) {
  const totalMinutes = hours * 60 + minutes
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-ink-2">{label}</p>
      <div className={`inline-flex items-center rounded-lg border border-border bg-panel ${disabled ? 'opacity-50' : ''}`}>
        <button
          type="button"
          disabled={disabled || totalMinutes <= 0}
          onClick={() => onStep(-15)}
          className="rounded-l-lg px-2.5 py-2 text-muted transition-colors hover:bg-row-hover hover:text-ink-2 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
          aria-label={`Decrease ${label} by 15 minutes`}
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="min-w-[6rem] border-x border-border px-3 py-2 text-center text-sm font-semibold tabular-nums text-ink">
          {hours}h {String(minutes).padStart(2, '0')}m
        </span>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onStep(15)}
          className="rounded-r-lg px-2.5 py-2 text-muted transition-colors hover:bg-row-hover hover:text-ink-2 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
          aria-label={`Increase ${label} by 15 minutes`}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

function WeekOffSelector({
  value,
  onChange,
  disabled,
}: {
  value: number[]
  onChange: (days: number[]) => void
  disabled?: boolean
}) {
  function toggle(day: number) {
    if (disabled) return
    onChange(value.includes(day) ? value.filter((d) => d !== day) : [...value, day])
  }

  return (
    <div className="flex flex-wrap gap-2">
      {DAY_LABELS.map((label, index) => {
        const selected = value.includes(index)
        return (
          <button
            key={index}
            type="button"
            disabled={disabled}
            onClick={() => toggle(index)}
            className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors ${
              selected
                ? 'border-primary bg-primary text-on-primary'
                : 'border-border bg-panel text-ink-2 hover:bg-row-hover'
            } ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}

function ThresholdScale({ halfDayMinutes, fullDayMinutes }: { halfDayMinutes: number; fullDayMinutes: number }) {
  return (
    <div className="mt-4 flex items-stretch gap-px overflow-hidden rounded-lg text-xs font-medium">
      <div className="flex flex-1 flex-col items-center justify-center bg-error-bg/70 px-2 py-2 text-error">
        <span>Absent</span>
        <span className="mt-0.5 text-[10px] font-normal opacity-70">&lt; {formatDuration(halfDayMinutes)}</span>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center bg-warning-bg/70 px-2 py-2 text-warning">
        <span>Half day</span>
        <span className="mt-0.5 text-[10px] font-normal opacity-70">&ge; {formatDuration(halfDayMinutes)}</span>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center bg-success-bg/70 px-2 py-2 text-success">
        <span>Full day</span>
        <span className="mt-0.5 text-[10px] font-normal opacity-70">&ge; {formatDuration(fullDayMinutes)}</span>
      </div>
    </div>
  )
}

function PolicySummary({ values }: { values: AttendanceSettingsFormValues }) {
  const workingDays = DAY_LABELS.filter((_, i) => !values.weekOffDays.includes(i))
  const offDays = values.weekOffDays.map((i) => DAY_LABELS[i])

  const fullMins = values.fullDayHours * 60 + values.fullDayMinutes
  const halfMins = values.halfDayHours * 60 + values.halfDayMinutes

  return (
    <div className="rounded-xl border border-border bg-panel p-5">
      <h3 className="mb-4 text-sm font-semibold text-ink">Your attendance policy</h3>
      <div className="space-y-4 text-sm">
        <div>
          <p className="font-medium text-ink">Working days</p>
          <p className="mt-0.5 text-ink-2">
            {workingDays.join(', ')}
            {offDays.length > 0 && <span className="text-muted"> ({offDays.join(', ')} off)</span>}
          </p>
        </div>
        <div>
          <p className="font-medium text-ink">Thresholds</p>
          <p className="mt-0.5 text-ink-2">
            Full day: {formatDuration(fullMins)} &middot; Half day: {formatDuration(halfMins)}
            {halfMins > 0 && <span className="text-muted"> &middot; Below {formatDuration(halfMins)}: Absent</span>}
          </p>
        </div>
        <div>
          <p className="font-medium text-ink">Regularization</p>
          <p className="mt-0.5 text-ink-2">
            {values.allowRegularization ? (
              <>
                Allowed
                {values.maxRegularizationsPerMonth != null
                  ? `, up to ${values.maxRegularizationsPerMonth}/month`
                  : ', no monthly limit'}
                {values.regularizationWindowDays != null
                  ? `, within ${values.regularizationWindowDays} days`
                  : ', no time limit'}
              </>
            ) : (
              'Not allowed'
            )}
          </p>
        </div>
      </div>
      <p className="mt-4 border-t border-border pt-3 text-xs text-muted">
        Changes apply to future attendance — past records aren't recalculated.
      </p>
    </div>
  )
}

function SectionCard({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof Clock
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <div className="rounded-xl border border-border bg-panel p-5">
      <div className="mb-4 flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-canvas">
          <Icon className="h-4.5 w-4.5 text-primary" />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
          <p className="mt-0.5 text-xs text-muted">{description}</p>
        </div>
      </div>
      {children}
    </div>
  )
}

function AttendanceSettingsForm() {
  const { data, isPending, isError, error } = useAttendanceSettings()
  const updateSettings = useUpdateAttendanceSettings()
  const [serverError, setServerError] = useState('')
  const [showToast, setShowToast] = useState(false)

  const {
    handleSubmit,
    watch,
    setValue,
    reset,
    register,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<AttendanceSettingsFormValues>({
    resolver: zodResolver(attendanceSettingsFormSchema),
    defaultValues: {
      fullDayHours: 8,
      fullDayMinutes: 0,
      halfDayHours: 4,
      halfDayMinutes: 0,
      weekOffDays: [0, 6],
      allowRegularization: true,
      maxRegularizationsPerMonth: null,
      regularizationWindowDays: null,
    },
  })

  useEffect(() => {
    if (data) {
      const s = data.settings
      reset({
        fullDayHours: Math.floor(s.fullDayMinutes / 60),
        fullDayMinutes: s.fullDayMinutes % 60,
        halfDayHours: Math.floor(s.halfDayMinutes / 60),
        halfDayMinutes: s.halfDayMinutes % 60,
        weekOffDays: s.weekOffDays,
        allowRegularization: s.allowRegularization,
        maxRegularizationsPerMonth: s.maxRegularizationsPerMonth,
        regularizationWindowDays: s.regularizationWindowDays,
      })
    }
  }, [data, reset])

  useEffect(() => {
    if (!showToast) return
    const timer = setTimeout(() => setShowToast(false), 3000)
    return () => clearTimeout(timer)
  }, [showToast])

  const values = watch()
  const allowRegularization = values.allowRegularization

  function stepDuration(hoursField: 'fullDayHours' | 'halfDayHours', minutesField: 'fullDayMinutes' | 'halfDayMinutes', delta: number) {
    const current = values[hoursField] * 60 + values[minutesField]
    const next = Math.max(0, current + delta)
    setValue(hoursField, Math.floor(next / 60), { shouldDirty: true })
    setValue(minutesField, next % 60, { shouldDirty: true })
  }

  async function handleFormSubmit(formValues: AttendanceSettingsFormValues) {
    setServerError('')
    try {
      await updateSettings.mutateAsync({
        fullDayMinutes: formValues.fullDayHours * 60 + formValues.fullDayMinutes,
        halfDayMinutes: formValues.halfDayHours * 60 + formValues.halfDayMinutes,
        weekOffDays: formValues.weekOffDays,
        allowRegularization: formValues.allowRegularization,
        maxRegularizationsPerMonth: formValues.allowRegularization ? formValues.maxRegularizationsPerMonth : null,
        regularizationWindowDays: formValues.allowRegularization ? formValues.regularizationWindowDays : null,
      })
      setShowToast(true)
    } catch (submitError) {
      setServerError(errorMessage(submitError, 'Could not save attendance settings. Please try again.'))
    }
  }

  if (isPending) return <LoadingState />

  if (isError) {
    return <p className="text-sm text-error">{errorMessage(error, 'Could not load attendance settings.')}</p>
  }

  const fullDayTotalMinutes = values.fullDayHours * 60 + values.fullDayMinutes
  const halfDayTotalMinutes = values.halfDayHours * 60 + values.halfDayMinutes

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)}>
      {serverError && (
        <p className="mb-4 rounded-lg border border-error bg-error-bg px-3 py-2.5 text-sm text-error">{serverError}</p>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_320px]">
        {/* Left — settings cards */}
        <div className="space-y-6">
          <SectionCard icon={Clock} title="Working hours" description="Minimum hours for a full or half day to be counted.">
            <div className="flex flex-wrap gap-6">
              <DurationInput
                label="Full day threshold"
                hours={values.fullDayHours}
                minutes={values.fullDayMinutes}
                onStep={(d) => stepDuration('fullDayHours', 'fullDayMinutes', d)}
              />
              <DurationInput
                label="Half day threshold"
                hours={values.halfDayHours}
                minutes={values.halfDayMinutes}
                onStep={(d) => stepDuration('halfDayHours', 'halfDayMinutes', d)}
              />
            </div>
            {errors.halfDayHours?.type === 'custom' && (
              <p className="mt-2 text-sm text-error">{errors.halfDayHours.message}</p>
            )}
            <ThresholdScale halfDayMinutes={halfDayTotalMinutes} fullDayMinutes={fullDayTotalMinutes} />
          </SectionCard>

          <SectionCard icon={Calendar} title="Weekly offs" description="Days employees have off every week.">
            <WeekOffSelector
              value={values.weekOffDays}
              onChange={(days) => setValue('weekOffDays', days, { shouldDirty: true })}
            />
            <p className="mt-2 text-xs text-muted">Also used when counting working days in leave requests.</p>
          </SectionCard>

          <SectionCard icon={FileCheck} title="Regularization" description="Allow employees to request corrections to their attendance.">
            <label className="flex cursor-pointer items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={allowRegularization}
                onClick={() => setValue('allowRegularization', !allowRegularization, { shouldDirty: true })}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  allowRegularization ? 'bg-primary' : 'bg-border'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-panel shadow transition-transform ${
                    allowRegularization ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
              <span className="text-sm font-medium text-ink">
                {allowRegularization ? 'Regularization enabled' : 'Regularization disabled'}
              </span>
            </label>

            {allowRegularization && (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="maxRegularizationsPerMonth" className="mb-1 block text-sm font-medium text-ink-2">
                    Max requests / month
                  </label>
                  <input
                    id="maxRegularizationsPerMonth"
                    type="number"
                    min={1}
                    placeholder="Unlimited"
                    className="w-full rounded-md border border-border bg-panel px-3 py-1.5 text-ink-2 placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                    {...register('maxRegularizationsPerMonth', {
                      setValueAs: (v: string) => (v === '' ? null : Number(v)),
                    })}
                    value={values.maxRegularizationsPerMonth ?? ''}
                  />
                  <p className="mt-1 text-xs text-muted">Leave blank for no limit.</p>
                  {errors.maxRegularizationsPerMonth && (
                    <p className="mt-1 text-sm text-error">{errors.maxRegularizationsPerMonth.message}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="regularizationWindowDays" className="mb-1 block text-sm font-medium text-ink-2">
                    Window (days)
                  </label>
                  <input
                    id="regularizationWindowDays"
                    type="number"
                    min={1}
                    placeholder="Unlimited"
                    className="w-full rounded-md border border-border bg-panel px-3 py-1.5 text-ink-2 placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                    {...register('regularizationWindowDays', {
                      setValueAs: (v: string) => (v === '' ? null : Number(v)),
                    })}
                    value={values.regularizationWindowDays ?? ''}
                  />
                  <p className="mt-1 text-xs text-muted">Leave blank for no limit.</p>
                  {errors.regularizationWindowDays && (
                    <p className="mt-1 text-sm text-error">{errors.regularizationWindowDays.message}</p>
                  )}
                </div>
              </div>
            )}
          </SectionCard>
        </div>

        {/* Right — policy summary (sticky) */}
        <div className="lg:sticky lg:top-6">
          <PolicySummary values={values} />
        </div>
      </div>

      {/* Sticky unsaved-changes bar */}
      {isDirty && (
        <div className="sticky bottom-0 z-10 -mx-4 mt-6 border-t border-border bg-panel/95 px-4 py-3 shadow-[0_-2px_8px_rgba(0,0,0,0.04)] backdrop-blur sm:-mx-6 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-2">Unsaved changes</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => { if (data) { const s = data.settings; reset({ fullDayHours: Math.floor(s.fullDayMinutes / 60), fullDayMinutes: s.fullDayMinutes % 60, halfDayHours: Math.floor(s.halfDayMinutes / 60), halfDayMinutes: s.halfDayMinutes % 60, weekOffDays: s.weekOffDays, allowRegularization: s.allowRegularization, maxRegularizationsPerMonth: s.maxRegularizationsPerMonth, regularizationWindowDays: s.regularizationWindowDays }) } }}
                className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-ink-2 hover:bg-row-hover"
              >
                Discard
              </button>
              <Button type="submit" fullWidth={false} isLoading={isSubmitting}>
                Save changes
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Success toast */}
      {showToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-lg border border-success/20 bg-success-bg px-4 py-2.5 text-sm font-medium text-success shadow-lg">
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
          Settings saved
        </div>
      )}
    </form>
  )
}

function AttendanceSettingsReadOnly() {
  const { data, isPending, isError, error } = useAttendanceSettings()

  if (isPending) return <LoadingState />

  if (isError) {
    return <p className="text-sm text-error">{errorMessage(error, 'Could not load attendance settings.')}</p>
  }

  const s = data.settings
  const workingDays = DAY_LABELS.filter((_, i) => !s.weekOffDays.includes(i))
  const offDays = s.weekOffDays.map((i) => DAY_LABELS[i])

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <SectionCard icon={Clock} title="Working hours" description="Minimum hours for a full or half day to be counted.">
          <div className="flex flex-wrap gap-6">
            <div>
              <p className="mb-1.5 text-sm font-medium text-ink-2">Full day threshold</p>
              <p className="text-sm font-semibold text-ink">{formatDuration(s.fullDayMinutes)}</p>
            </div>
            <div>
              <p className="mb-1.5 text-sm font-medium text-ink-2">Half day threshold</p>
              <p className="text-sm font-semibold text-ink">{formatDuration(s.halfDayMinutes)}</p>
            </div>
          </div>
          <ThresholdScale halfDayMinutes={s.halfDayMinutes} fullDayMinutes={s.fullDayMinutes} />
        </SectionCard>

        <SectionCard icon={Calendar} title="Weekly offs" description="Days employees have off every week.">
          <div className="flex flex-wrap gap-2">
            {DAY_LABELS.map((label, index) => {
              const isOff = s.weekOffDays.includes(index)
              return (
                <span
                  key={index}
                  className={`rounded-lg border px-3.5 py-2 text-sm font-medium ${
                    isOff ? 'border-primary bg-primary text-on-primary' : 'border-border bg-panel text-ink-2'
                  }`}
                >
                  {label}
                </span>
              )
            })}
          </div>
        </SectionCard>

        <SectionCard icon={FileCheck} title="Regularization" description="Allow employees to request corrections to their attendance.">
          <p className="text-sm text-ink-2">
            {s.allowRegularization ? (
              <>
                <span className="font-medium text-success">Enabled</span>
                {s.maxRegularizationsPerMonth != null
                  ? ` · Up to ${s.maxRegularizationsPerMonth} requests/month`
                  : ' · No monthly limit'}
                {s.regularizationWindowDays != null
                  ? ` · Within ${s.regularizationWindowDays} days`
                  : ' · No time limit'}
              </>
            ) : (
              <span className="font-medium text-muted">Disabled</span>
            )}
          </p>
        </SectionCard>
      </div>

      <div className="lg:sticky lg:top-6">
        <div className="rounded-xl border border-border bg-panel p-5">
          <h3 className="mb-4 text-sm font-semibold text-ink">Your attendance policy</h3>
          <div className="space-y-4 text-sm">
            <div>
              <p className="font-medium text-ink">Working days</p>
              <p className="mt-0.5 text-ink-2">
                {workingDays.join(', ')}
                {offDays.length > 0 && <span className="text-muted"> ({offDays.join(', ')} off)</span>}
              </p>
            </div>
            <div>
              <p className="font-medium text-ink">Thresholds</p>
              <p className="mt-0.5 text-ink-2">
                Full day: {formatDuration(s.fullDayMinutes)} &middot; Half day: {formatDuration(s.halfDayMinutes)}
              </p>
            </div>
            <div>
              <p className="font-medium text-ink">Regularization</p>
              <p className="mt-0.5 text-ink-2">
                {s.allowRegularization ? (
                  <>
                    Allowed
                    {s.maxRegularizationsPerMonth != null
                      ? `, up to ${s.maxRegularizationsPerMonth}/month`
                      : ', no monthly limit'}
                    {s.regularizationWindowDays != null
                      ? `, within ${s.regularizationWindowDays} days`
                      : ', no time limit'}
                  </>
                ) : (
                  'Not allowed'
                )}
              </p>
            </div>
          </div>
          <p className="mt-4 border-t border-border pt-3 text-xs text-muted">
            Changes apply to future attendance — past records aren't recalculated.
          </p>
        </div>
      </div>
    </div>
  )
}

export function AttendanceSettingsPage() {
  const { canManageEmployees: isAdmin, isLoading } = useActiveMemberRole()

  if (isLoading) return <LoadingState />

  return (
    <div>
      <h1 className="mb-6 text-lg font-semibold text-ink">Attendance settings</h1>
      {isAdmin ? <AttendanceSettingsForm /> : <AttendanceSettingsReadOnly />}
    </div>
  )
}
