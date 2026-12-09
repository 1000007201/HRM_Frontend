import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Download,
  FileText,
  Hash,
  Mail,
  MoreHorizontal,
  Phone,
  Trash2,
  Upload,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { FormInput } from '../../components/ui/FormInput'
import { FormSelect } from '../../components/ui/FormSelect'
import { Modal } from '../../components/ui/Modal'
import { LoadingState, Spinner } from '../../components/ui/Spinner'
import { ApiError, errorMessage } from '../../lib/apiClient'
import { useActiveMemberRole } from '../../lib/useActiveMemberRole'
import { formatDate } from '../../lib/format'
import { avatarColorClass, getInitials } from '../../lib/avatar'
import {
  useAllEmployees,
  useDeleteEmployeeDocument,
  useEmployee,
  useEmployeeDocuments,
  useInvitationLink,
  useInviteEmployee,
  useUpdateEmployee,
  useUploadEmployeeDocument,
} from '../../features/employees/hooks'
import { employeeDocumentDownloadUrl } from '../../features/employees/api'
import {
  EMPLOYEE_DOCUMENT_TYPES,
  EMPLOYEE_DOCUMENT_TYPE_LABELS,
  type Employee,
  type EmployeeDocumentType,
} from '../../features/employees/types'
import { EmployeeStatusBadge } from '../../features/employees/StatusBadge'
import { useEmployeeLeaveBalances } from '../../features/leave/hooks'
import { useEmployeeMonth } from '../../features/attendance/hooks'
import { toMonthKey } from '../../features/attendance/display'
import { SalaryStructurePanel } from '../../features/salary/SalaryStructurePanel'
import { PayslipHistoryPanel } from '../../features/payroll/PayslipHistoryPanel'
import { TaxDeclarationPanel } from '../../features/payroll/TaxDeclarationPanel'

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function computeTenure(joiningDate: string | null): string | null {
  if (!joiningDate) return null
  const joined = new Date(joiningDate)
  const now = new Date()
  let years = now.getFullYear() - joined.getUTCFullYear()
  let months = now.getMonth() - joined.getUTCMonth()
  if (now.getDate() < joined.getUTCDate()) months--
  if (months < 0) {
    years--
    months += 12
  }
  if (years < 1) return months < 1 ? 'Less than a month' : `${months} mo${months === 1 ? '' : 's'}`
  const monthPart = months > 0 ? ` ${months} mo${months === 1 ? '' : 's'}` : ''
  return `${years} yr${years === 1 ? '' : 's'}${monthPart}`
}

function roleLabel(role: string): string {
  return role.charAt(0) + role.slice(1).toLowerCase()
}

const PROFILE_FIELDS: { key: keyof Employee; label: string }[] = [
  { key: 'designation', label: 'Designation' },
  { key: 'departmentId', label: 'Department' },
  { key: 'joiningDate', label: 'Joining date' },
  { key: 'employeeCode', label: 'Employee code' },
  { key: 'phone', label: 'Phone' },
  { key: 'dateOfBirth', label: 'Date of birth' },
  { key: 'gender', label: 'Gender' },
  { key: 'address', label: 'Address' },
  { key: 'emergencyContactName', label: 'Emergency contact' },
  { key: 'emergencyContactPhone', label: 'Emergency phone' },
]

function computeCompleteness(employee: Employee): { percent: number; missing: string[] } {
  const missing: string[] = []
  for (const field of PROFILE_FIELDS) {
    if (employee[field.key] === null || employee[field.key] === undefined) {
      missing.push(field.label)
    }
  }
  const filled = PROFILE_FIELDS.length - missing.length
  const percent = Math.round((filled / PROFILE_FIELDS.length) * 100)
  return { percent, missing }
}

// ─── Copy-to-clipboard button ───────────────────────────────────────────────

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined)

  function handleCopy() {
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      clearTimeout(timeoutRef.current)
      timeoutRef.current = setTimeout(() => setCopied(false), 2000)
    })
  }

  useEffect(() => () => clearTimeout(timeoutRef.current), [])

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="rounded p-0.5 text-muted hover:text-ink-2"
      aria-label={`Copy ${text}`}
    >
      {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  )
}

// ─── Three-dot actions menu ─────────────────────────────────────────────────

function ActionsMenu({
  employee,
  onDeactivate,
}: {
  employee: Employee
  onDeactivate: () => void
}) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const inviteEmployee = useInviteEmployee(employee.id)
  const invitationLink = useInvitationLink(employee.id)
  const [linkCopied, setLinkCopied] = useState(false)
  const hasPortalAccess = employee.userId !== null

  useEffect(() => {
    if (!open) return
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  async function handleCopyInviteLink() {
    const result = await invitationLink.mutateAsync()
    void navigator.clipboard.writeText(result.url).then(() => {
      setLinkCopied(true)
      setTimeout(() => setLinkCopied(false), 2000)
    })
  }

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="rounded-lg border border-border p-2 text-ink-2 hover:bg-row-hover"
        aria-label="More actions"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-20 mt-1 w-56 rounded-lg border border-border bg-panel py-1 shadow-lg">
          {!hasPortalAccess && !employee.invitedAt && (
            <button
              type="button"
              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-ink-2 hover:bg-row-hover"
              disabled={inviteEmployee.isPending}
              onClick={() => {
                inviteEmployee.mutate(undefined, { onSuccess: () => setOpen(false) })
              }}
            >
              <UserPlus className="h-4 w-4" />
              {inviteEmployee.isPending ? 'Sending…' : 'Invite to portal'}
            </button>
          )}
          {!hasPortalAccess && employee.invitedAt && (
            <button
              type="button"
              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-ink-2 hover:bg-row-hover"
              disabled={invitationLink.isPending}
              onClick={handleCopyInviteLink}
            >
              <Copy className="h-4 w-4" />
              {linkCopied ? 'Link copied!' : invitationLink.isPending ? 'Fetching…' : 'Copy invite link'}
            </button>
          )}
          {employee.isActive && (
            <button
              type="button"
              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-error hover:bg-row-hover"
              onClick={() => {
                setOpen(false)
                onDeactivate()
              }}
            >
              <UserMinus className="h-4 w-4" />
              Deactivate
            </button>
          )}
          {!employee.isActive && (
            <button
              type="button"
              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-success hover:bg-row-hover"
              onClick={() => {
                setOpen(false)
                onDeactivate()
              }}
            >
              <UserPlus className="h-4 w-4" />
              Activate
            </button>
          )}
        </div>
      )}
      {inviteEmployee.isError && (
        <p className="absolute right-0 mt-1 w-56 rounded-lg border border-error bg-error-bg px-3 py-2 text-xs text-error">
          {errorMessage(inviteEmployee.error, 'Could not send the invitation.')}
        </p>
      )}
    </div>
  )
}

// ─── Deactivate confirmation dialog ─────────────────────────────────────────

function DeactivateDialog({
  employee,
  onClose,
}: {
  employee: Employee
  onClose: () => void
}) {
  const updateEmployee = useUpdateEmployee(employee.id)
  const [leavingDate, setLeavingDate] = useState(employee.leavingDate?.slice(0, 10) ?? '')
  const isActivating = !employee.isActive

  async function handleConfirm() {
    const input = isActivating
      ? { isActive: true, leavingDate: null as string | null }
      : { isActive: false, ...(leavingDate ? { leavingDate } : {}) }
    await updateEmployee.mutateAsync(input)
    onClose()
  }

  return (
    <Modal title={isActivating ? 'Activate employee' : 'Deactivate employee'} onClose={onClose}>
      <p className="mb-4 text-sm text-ink-2">
        {isActivating
          ? `Are you sure you want to reactivate ${employee.fullName}?`
          : `Are you sure you want to deactivate ${employee.fullName}? They will lose portal access.`}
      </p>
      {!isActivating && (
        <FormInput
          id="leavingDate"
          label="Leaving date"
          type="date"
          value={leavingDate}
          onChange={(event) => setLeavingDate(event.target.value)}
        />
      )}
      {updateEmployee.isError && (
        <p className="mb-3 rounded-lg border border-error bg-error-bg px-3 py-2 text-sm text-error">
          {errorMessage(updateEmployee.error, 'Could not update this employee.')}
        </p>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" fullWidth={false} onClick={onClose}>
          Cancel
        </Button>
        <Button
          fullWidth={false}
          isLoading={updateEmployee.isPending}
          onClick={handleConfirm}
          className={isActivating ? '' : '!bg-error hover:!bg-error/90'}
        >
          {isActivating ? 'Activate' : 'Deactivate'}
        </Button>
      </div>
    </Modal>
  )
}

// ─── Profile header ─────────────────────────────────────────────────────────

function ProfileHeader({
  employee,
  canManage,
}: {
  employee: Employee
  canManage: boolean
}) {
  const [showDeactivate, setShowDeactivate] = useState(false)
  const tenure = computeTenure(employee.joiningDate)

  return (
    <>
      <div className="rounded-xl border border-border bg-panel p-4 sm:p-6">
        {/* Top row: avatar + name + actions */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div
            className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-lg font-semibold sm:h-16 sm:w-16 sm:text-xl ${avatarColorClass(employee.fullName)}`}
          >
            {getInitials(employee.fullName)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold text-ink sm:text-xl">{employee.fullName}</h1>
              <EmployeeStatusBadge isActive={employee.isActive} />
            </div>
            <p className="text-sm text-ink-2">
              {employee.designation ?? 'No designation'}
              {employee.department && ` · ${employee.department.name}`}
            </p>
          </div>
          {canManage && (
            <div className="flex shrink-0 items-center gap-2">
              <Link
                to={`/employees/${employee.id}/edit`}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-hover"
              >
                Edit
              </Link>
              <ActionsMenu employee={employee} onDeactivate={() => setShowDeactivate(true)} />
            </div>
          )}
        </div>

        {/* Quick facts row */}
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-4">
          {employee.employeeCode && (
            <QuickFact icon={Hash} label="Employee code" value={employee.employeeCode} />
          )}
          <QuickFact
            icon={Calendar}
            label="Joined"
            value={
              employee.joiningDate
                ? `${formatDate(employee.joiningDate)}${tenure ? ` (${tenure})` : ''}`
                : 'Not set'
            }
          />
          {employee.manager && (
            <div className="flex items-center gap-2 text-sm">
              <Users className="h-3.5 w-3.5 text-muted" />
              <span className="text-muted">Reports to</span>
              <Link to={`/employees/${employee.manager.id}`} className="font-medium text-primary hover:underline">
                {employee.manager.fullName}
              </Link>
            </div>
          )}
          <div className="flex items-center gap-2 text-sm">
            <Mail className="h-3.5 w-3.5 text-muted" />
            <span className="text-ink-2">{employee.email}</span>
            <CopyButton text={employee.email} />
          </div>
          {employee.phone && (
            <div className="flex items-center gap-2 text-sm">
              <Phone className="h-3.5 w-3.5 text-muted" />
              <span className="text-ink-2">{employee.phone}</span>
              <CopyButton text={employee.phone} />
            </div>
          )}
        </div>
      </div>

      {showDeactivate && <DeactivateDialog employee={employee} onClose={() => setShowDeactivate(false)} />}
    </>
  )
}

function QuickFact({ icon: Icon, label, value }: { icon: typeof Hash; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <Icon className="h-3.5 w-3.5 text-muted" />
      <span className="text-muted">{label}</span>
      <span className="font-medium text-ink-2">{value}</span>
    </div>
  )
}

// ─── Overview tab ───────────────────────────────────────────────────────────

function OverviewTab({ employee, canManage }: { employee: Employee; canManage: boolean }) {
  const tenure = computeTenure(employee.joiningDate)

  return (
    <div className="space-y-5">
      {/* Employment */}
      <OverviewCard title="Employment" icon={Briefcase}>
        <FieldRow label="Department" value={employee.department?.name} editField="departmentId" employeeId={employee.id} canManage={canManage} />
        <FieldRow label="Designation" value={employee.designation} editField="designation" employeeId={employee.id} canManage={canManage} />
        <FieldRow label="Role">
          <span className="inline-block rounded-full bg-neutral px-2 py-0.5 text-xs font-medium text-neutral-ink">
            {roleLabel(employee.role)}
          </span>
        </FieldRow>
        <FieldRow label="Reporting to">
          {employee.manager ? (
            <Link to={`/employees/${employee.manager.id}`} className="text-sm text-primary hover:underline">
              {employee.manager.fullName}
            </Link>
          ) : (
            <NotAdded editField="managerId" employeeId={employee.id} canManage={canManage} />
          )}
        </FieldRow>
        <FieldRow label="Joined" value={employee.joiningDate ? formatDate(employee.joiningDate) : null} editField="joiningDate" employeeId={employee.id} canManage={canManage} />
        {tenure && <FieldRow label="Tenure"><span className="text-sm text-ink-2">{tenure}</span></FieldRow>}
        {employee.leavingDate && (
          <FieldRow label="Leaving date"><span className="text-sm text-ink-2">{formatDate(employee.leavingDate)}</span></FieldRow>
        )}
        <FieldRow label="Employee code" value={employee.employeeCode} editField="employeeCode" employeeId={employee.id} canManage={canManage} />
        <FieldRow label="Portal access">
          <PortalDot employee={employee} />
        </FieldRow>
      </OverviewCard>

      {/* Personal */}
      <OverviewCard title="Personal" icon={Users}>
        <FieldRow label="Date of birth" value={employee.dateOfBirth ? formatDate(employee.dateOfBirth) : null} editField="dateOfBirth" employeeId={employee.id} canManage={canManage} />
        <FieldRow label="Gender" value={employee.gender} editField="gender" employeeId={employee.id} canManage={canManage} />
        <FieldRow label="Address" value={employee.address} editField="address" employeeId={employee.id} canManage={canManage} fullWidth />
      </OverviewCard>

      {/* Contact */}
      <OverviewCard title="Contact" icon={Phone}>
        <FieldRow label="Email"><span className="text-sm text-ink-2">{employee.email}</span></FieldRow>
        <FieldRow label="Phone" value={employee.phone} editField="phone" employeeId={employee.id} canManage={canManage} />
        <FieldRow label="Emergency contact" value={employee.emergencyContactName} editField="emergencyContactName" employeeId={employee.id} canManage={canManage} />
        <FieldRow label="Emergency phone" value={employee.emergencyContactPhone} editField="emergencyContactPhone" employeeId={employee.id} canManage={canManage} />
      </OverviewCard>
    </div>
  )
}

function OverviewCard({
  title,
  icon: Icon,
  children,
}: {
  title: string
  icon: typeof Briefcase
  children: React.ReactNode
}) {
  return (
    <div className="rounded-xl border border-border bg-panel">
      <div className="flex items-center gap-2 border-b border-border px-5 py-3">
        <Icon className="h-4 w-4 text-muted" />
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
      </div>
      <div className="grid grid-cols-1 gap-x-6 gap-y-3 px-5 py-4 sm:grid-cols-2">{children}</div>
    </div>
  )
}

function FieldRow({
  label,
  value,
  editField,
  employeeId,
  canManage,
  fullWidth,
  children,
}: {
  label: string
  value?: string | null
  editField?: string
  employeeId?: string
  canManage?: boolean
  fullWidth?: boolean
  children?: React.ReactNode
}) {
  return (
    <div className={fullWidth ? 'sm:col-span-2' : ''}>
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className="mt-0.5">
        {children ?? (
          value ? (
            <span className="text-sm text-ink-2">{value}</span>
          ) : (
            <NotAdded editField={editField} employeeId={employeeId} canManage={canManage} />
          )
        )}
      </dd>
    </div>
  )
}

function NotAdded({
  editField,
  employeeId,
  canManage,
}: {
  editField?: string
  employeeId?: string
  canManage?: boolean
}) {
  if (canManage && editField && employeeId) {
    return (
      <span className="text-sm text-muted">
        Not added{' '}
        <Link
          to={`/employees/${employeeId}/edit`}
          className="text-primary hover:underline"
        >
          Add
        </Link>
      </span>
    )
  }
  return <span className="text-sm text-muted">Not added</span>
}

function PortalDot({ employee }: { employee: Employee }) {
  if (employee.userId !== null) {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm">
        <span className="h-1.5 w-1.5 rounded-full bg-success" />
        <span className="text-success">Active</span>
      </span>
    )
  }
  if (employee.invitedAt) {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm">
        <span className="h-1.5 w-1.5 rounded-full bg-accent" />
        <span className="text-accent">Invited</span>
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <span className="h-1.5 w-1.5 rounded-full bg-muted" />
      <span className="text-muted">No access</span>
    </span>
  )
}

// ─── Profile completeness ───────────────────────────────────────────────────

function ProfileCompleteness({ employee }: { employee: Employee }) {
  const { percent, missing } = computeCompleteness(employee)
  const [expanded, setExpanded] = useState(false)

  if (percent === 100) return null

  return (
    <div className="rounded-xl border border-border bg-panel p-4">
      <button
        type="button"
        className="flex w-full items-center justify-between text-left"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-2">
          <div className="relative h-8 w-8">
            <svg className="h-8 w-8 -rotate-90" viewBox="0 0 36 36">
              <circle cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" className="text-border" strokeWidth="3" />
              <circle
                cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" className="text-primary"
                strokeWidth="3" strokeDasharray={`${percent} ${100 - percent}`} strokeLinecap="round"
              />
            </svg>
          </div>
          <span className="text-sm font-medium text-ink">Profile {percent}% complete</span>
        </div>
        <ChevronRight className={`h-4 w-4 text-muted transition-transform ${expanded ? 'rotate-90' : ''}`} />
      </button>
      {expanded && (
        <div className="mt-3 border-t border-border pt-3">
          <p className="mb-2 text-xs text-muted">Missing fields:</p>
          <div className="flex flex-wrap gap-1.5">
            {missing.map((field) => (
              <span key={field} className="rounded-full bg-canvas px-2.5 py-0.5 text-xs text-ink-2">
                {field}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Side panel cards ───────────────────────────────────────────────────────

function LeaveBalanceCard({ employeeId }: { employeeId: string }) {
  const { data, isPending, isError } = useEmployeeLeaveBalances(employeeId)

  return (
    <SidePanelCard title="Leave balance" icon={Calendar}>
      {isPending && <Spinner size="sm" />}
      {isError && <p className="text-xs text-muted">Could not load leave balances.</p>}
      {data && data.balances.length === 0 && <p className="text-xs text-muted">No leave types configured.</p>}
      {data && data.balances.length > 0 && (
        <div className="space-y-2">
          {data.balances.map((balance) => (
            <div key={balance.leaveTypeId} className="flex items-center justify-between">
              <span className="text-sm text-ink-2">{balance.name}</span>
              <span className="text-sm font-medium text-ink">
                {Number(balance.availableDays)}{' '}
                <span className="text-xs text-muted">/ {Number(balance.accruedDays)}</span>
              </span>
            </div>
          ))}
        </div>
      )}
    </SidePanelCard>
  )
}

function AttendanceCard({ employeeId }: { employeeId: string }) {
  const currentMonth = toMonthKey(new Date())
  const { data, isPending, isError } = useEmployeeMonth(employeeId, currentMonth)

  const counts = { present: 0, absent: 0, onLeave: 0 }
  if (data) {
    for (const day of data.days) {
      if (day.status === 'PRESENT') counts.present++
      else if (day.status === 'HALF_DAY') counts.present += 0.5
      else if (day.status === 'ABSENT') counts.absent++
      else if (day.status === 'ON_LEAVE') counts.onLeave++
    }
  }

  return (
    <SidePanelCard title="Attendance this month" icon={Clock}>
      {isPending && <Spinner size="sm" />}
      {isError && <p className="text-xs text-muted">Could not load attendance.</p>}
      {data && (
        <div className="flex gap-4">
          <AttendanceStat label="Present" value={counts.present} colorClass="text-success" />
          <AttendanceStat label="Absent" value={counts.absent} colorClass="text-error" />
          <AttendanceStat label="On leave" value={counts.onLeave} colorClass="text-on-leave" />
        </div>
      )}
    </SidePanelCard>
  )
}

function AttendanceStat({ label, value, colorClass }: { label: string; value: number; colorClass: string }) {
  return (
    <div className="text-center">
      <p className={`text-lg font-semibold ${colorClass}`}>{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  )
}

function ReportingLineCard({ employee }: { employee: Employee }) {
  const { data: allEmployees } = useAllEmployees()
  const directReports = allEmployees?.filter((emp) => emp.managerId === employee.id && emp.isActive) ?? []

  return (
    <SidePanelCard title="Reporting line" icon={Users}>
      {employee.manager && (
        <div className="mb-3">
          <p className="mb-1.5 text-xs font-medium text-muted">Reports to</p>
          <Link to={`/employees/${employee.manager.id}`} className="flex items-center gap-2 rounded-lg p-1.5 hover:bg-row-hover">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${avatarColorClass(employee.manager.fullName)}`}
            >
              {getInitials(employee.manager.fullName)}
            </span>
            <span className="text-sm font-medium text-primary">{employee.manager.fullName}</span>
          </Link>
        </div>
      )}
      {directReports.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-medium text-muted">Direct reports ({directReports.length})</p>
          <div className="space-y-0.5">
            {directReports.map((report) => (
              <Link
                key={report.id}
                to={`/employees/${report.id}`}
                className="flex items-center gap-2 rounded-lg p-1.5 hover:bg-row-hover"
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${avatarColorClass(report.fullName)}`}
                >
                  {getInitials(report.fullName)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm text-ink-2">{report.fullName}</p>
                  {report.designation && <p className="truncate text-xs text-muted">{report.designation}</p>}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
      {!employee.manager && directReports.length === 0 && (
        <p className="text-xs text-muted">No reporting structure set up.</p>
      )}
    </SidePanelCard>
  )
}

function DocumentsQuickCard({ employeeId }: { employeeId: string }) {
  const { data } = useEmployeeDocuments(employeeId)
  const count = data?.documents.length ?? 0

  return (
    <SidePanelCard title="Documents" icon={FileText}>
      <div className="flex items-center justify-between">
        <span className="text-sm text-ink-2">{count} document{count !== 1 ? 's' : ''} uploaded</span>
      </div>
    </SidePanelCard>
  )
}

function SidePanelCard({
  title,
  icon: Icon,
  children,
}: {
  title: string
  icon: typeof Calendar
  children: React.ReactNode
}) {
  return (
    <div className="rounded-xl border border-border bg-panel p-4">
      <div className="mb-3 flex items-center gap-2">
        <Icon className="h-4 w-4 text-muted" />
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
      </div>
      {children}
    </div>
  )
}

// ─── Documents tab ──────────────────────────────────────────────────────────

function DocumentsPanel({ employeeId }: { employeeId: string }) {
  const { data, isPending, isError } = useEmployeeDocuments(employeeId)
  const deleteDocument = useDeleteEmployeeDocument(employeeId)
  const [showUpload, setShowUpload] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink">Documents</h3>
        <Button fullWidth={false} onClick={() => setShowUpload(true)}>
          <Upload className="mr-1.5 h-3.5 w-3.5" />
          Upload document
        </Button>
      </div>

      {isPending && <LoadingState padding="py-6" />}
      {isError && <p className="text-sm text-error">Could not load documents.</p>}
      {data && data.documents.length === 0 && (
        <div className="rounded-xl border border-dashed border-border bg-canvas px-6 py-10 text-center">
          <FileText className="mx-auto mb-2 h-8 w-8 text-muted" />
          <p className="text-sm text-muted">No documents yet — upload an ID, offer letter or certificates.</p>
        </div>
      )}
      {data && data.documents.length > 0 && (
        <div className="rounded-xl border border-border bg-panel">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted">
                <th className="px-4 py-2.5 font-medium">Type</th>
                <th className="px-4 py-2.5 font-medium">File</th>
                <th className="px-4 py-2.5 font-medium">Uploaded</th>
                <th className="px-4 py-2.5 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {data.documents.map((document) => (
                <tr key={document.id} className="border-b border-border last:border-0 hover:bg-row-hover">
                  <td className="px-4 py-2.5 text-ink-2">{EMPLOYEE_DOCUMENT_TYPE_LABELS[document.type]}</td>
                  <td className="px-4 py-2.5">
                    <p className="text-ink-2">{document.fileName}</p>
                    <p className="text-xs text-muted">{formatFileSize(document.fileSize)}</p>
                  </td>
                  <td className="px-4 py-2.5 text-ink-2">{formatDate(document.createdAt)}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex justify-end gap-1">
                      <a
                        href={employeeDocumentDownloadUrl(employeeId, document.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-md p-1.5 text-ink-2 hover:bg-row-hover"
                        aria-label={`Download ${document.fileName}`}
                      >
                        <Download className="h-4 w-4" />
                      </a>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(document.id)}
                        className="rounded-md p-1.5 text-error hover:bg-row-hover"
                        aria-label={`Delete ${document.fileName}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {deleteDocument.isError && (
        <p className="text-sm text-error">{errorMessage(deleteDocument.error, 'Could not delete the document.')}</p>
      )}

      {confirmDeleteId && (
        <Modal title="Delete document" onClose={() => setConfirmDeleteId(null)}>
          <p className="mb-4 text-sm text-ink-2">Are you sure you want to delete this document? This cannot be undone.</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" fullWidth={false} onClick={() => setConfirmDeleteId(null)}>
              Cancel
            </Button>
            <Button
              fullWidth={false}
              className="!bg-error hover:!bg-error/90"
              isLoading={deleteDocument.isPending}
              onClick={() => {
                deleteDocument.mutate(confirmDeleteId, { onSuccess: () => setConfirmDeleteId(null) })
              }}
            >
              Delete
            </Button>
          </div>
        </Modal>
      )}

      {showUpload && <UploadDocumentDialog employeeId={employeeId} onClose={() => setShowUpload(false)} />}
    </div>
  )
}

function UploadDocumentDialog({ employeeId, onClose }: { employeeId: string; onClose: () => void }) {
  const uploadDocument = useUploadEmployeeDocument(employeeId)
  const [type, setType] = useState<EmployeeDocumentType>(EMPLOYEE_DOCUMENT_TYPES[0])
  const [file, setFile] = useState<File | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleDrop = useCallback((event: React.DragEvent) => {
    event.preventDefault()
    setDragOver(false)
    const dropped = event.dataTransfer.files[0]
    if (dropped) setFile(dropped)
  }, [])

  function handleUpload() {
    if (!file) return
    uploadDocument.mutate(
      { type, file },
      { onSuccess: () => onClose() },
    )
  }

  return (
    <Modal title="Upload document" onClose={onClose}>
      <FormSelect
        id="docType"
        label="Document type"
        value={type}
        onChange={(event) => setType(event.target.value as EmployeeDocumentType)}
      >
        {EMPLOYEE_DOCUMENT_TYPES.map((documentType) => (
          <option key={documentType} value={documentType}>
            {EMPLOYEE_DOCUMENT_TYPE_LABELS[documentType]}
          </option>
        ))}
      </FormSelect>

      <div
        className={`mt-1 flex flex-col items-center rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors ${
          dragOver ? 'border-primary bg-primary/5' : 'border-border'
        }`}
        onDragOver={(event) => { event.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        <Upload className="mb-2 h-6 w-6 text-muted" />
        {file ? (
          <div className="flex items-center gap-2">
            <span className="text-sm text-ink-2">{file.name}</span>
            <button type="button" onClick={() => setFile(null)} className="text-muted hover:text-error">
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <>
            <p className="text-sm text-ink-2">
              Drop file here or{' '}
              <button type="button" className="text-primary hover:underline" onClick={() => fileInputRef.current?.click()}>
                browse
              </button>
            </p>
            <p className="mt-1 text-xs text-muted">PDF, JPG, PNG · max 5 MB</p>
          </>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,image/jpeg,image/png"
          className="hidden"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
      </div>

      {uploadDocument.isError && (
        <p className="mt-3 rounded-lg border border-error bg-error-bg px-3 py-2 text-sm text-error">
          {errorMessage(uploadDocument.error, 'Could not upload the file.')}
        </p>
      )}

      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" fullWidth={false} onClick={onClose}>
          Cancel
        </Button>
        <Button fullWidth={false} disabled={!file} isLoading={uploadDocument.isPending} onClick={handleUpload}>
          Upload
        </Button>
      </div>
    </Modal>
  )
}

// ─── Main page ──────────────────────────────────────────────────────────────

type TabKey = 'overview' | 'salary' | 'payslips' | 'tax' | 'documents'

const TAB_LABELS: Record<TabKey, string> = {
  overview: 'Overview',
  salary: 'Salary structure',
  payslips: 'Payslips',
  tax: 'Tax declaration',
  documents: 'Documents',
}

export function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data, isPending, isError, error } = useEmployee(id!)
  const { canManageEmployees } = useActiveMemberRole()
  const [activeTab, setActiveTab] = useState<TabKey>('overview')

  if (isPending) return <LoadingState />

  if (isError) {
    return (
      <p className="text-sm text-error">
        {error instanceof ApiError && error.status === 404 ? 'Employee not found.' : 'Could not load this employee.'}
      </p>
    )
  }

  const { employee } = data
  const tabs: TabKey[] = canManageEmployees
    ? ['overview', 'salary', 'payslips', 'tax', 'documents']
    : ['overview']

  return (
    <div>
      <Link to="/employees" className="mb-4 inline-block text-sm text-primary hover:underline">
        ← Back to employees
      </Link>

      <ProfileHeader employee={employee} canManage={canManageEmployees} />

      {/* Tabs */}
      <div className="mt-6 -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex gap-1 border-b border-border">
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                activeTab === tab
                  ? 'border-primary text-primary'
                  : 'border-transparent text-ink-2 hover:text-ink'
              }`}
            >
              {TAB_LABELS[tab]}
            </button>
          ))}
        </div>
      </div>

      {/* Content area: two columns on overview/documents, full-width on others */}
      {activeTab === 'overview' ? (
        <div className="mt-6 flex flex-col gap-6 lg:flex-row">
          <div className="min-w-0 flex-1 lg:max-w-[65%]">
            <OverviewTab employee={employee} canManage={canManageEmployees} />
          </div>
          <div className="w-full space-y-4 lg:w-80">
            {canManageEmployees && <ProfileCompleteness employee={employee} />}
            <LeaveBalanceCard employeeId={employee.id} />
            <AttendanceCard employeeId={employee.id} />
            <ReportingLineCard employee={employee} />
            <DocumentsQuickCard employeeId={employee.id} />
          </div>
        </div>
      ) : activeTab === 'documents' && canManageEmployees ? (
        <div className="mt-6 max-w-3xl">
          <DocumentsPanel employeeId={employee.id} />
        </div>
      ) : activeTab === 'salary' && canManageEmployees ? (
        <div className="mt-6 max-w-3xl">
          <SalaryStructurePanel employeeId={employee.id} />
        </div>
      ) : activeTab === 'payslips' && canManageEmployees ? (
        <div className="mt-6 max-w-3xl">
          <PayslipHistoryPanel employeeId={employee.id} />
        </div>
      ) : activeTab === 'tax' && canManageEmployees ? (
        <div className="mt-6 max-w-3xl">
          <TaxDeclarationPanel employeeId={employee.id} />
        </div>
      ) : null}
    </div>
  )
}
