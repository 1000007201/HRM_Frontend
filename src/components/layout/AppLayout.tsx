import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  Banknote,
  Bell,
  Building2,
  Calendar,
  Check,
  CheckCircle,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Coins,
  Ellipsis,
  GitBranch,
  LayoutGrid,
  List,
  LogIn,
  LogOut,
  Mail,
  Menu,
  Monitor,
  Moon,
  Receipt,
  Search,
  Settings,
  Sun,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react'
import { authClient } from '../../lib/auth-client'
import { useTheme, type Theme } from '../../lib/theme'
import { useActiveMemberRole } from '../../lib/useActiveMemberRole'
import { usePendingManagerExpenses } from '../../features/expenses/hooks'
import { useAttendanceSettings, useCheckIn, useCheckOut, useMyMonth } from '../../features/attendance/hooks'
import { formatClockTime, formatWorkedMinutes, todayDateKey, toMonthKey } from '../../features/attendance/display'
import type { AttendanceStatus } from '../../features/attendance/types'
import { errorMessage } from '../../lib/apiClient'
import { Spinner } from '../ui/Spinner'

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mql = window.matchMedia(query)
    const handler = (e: MediaQueryListEvent) => setMatches(e.matches)
    mql.addEventListener('change', handler)
    setMatches(mql.matches)
    return () => mql.removeEventListener('change', handler)
  }, [query])
  return matches
}

type NavPermission = 'manageEmployees' | 'approveRequests' | 'approveExpenses'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
  permission?: NavPermission
}

interface NavGroup {
  label: string
  icon: LucideIcon
  items: NavItem[]
}

type SidebarEntry = NavItem | NavGroup

function isNavGroup(entry: SidebarEntry): entry is NavGroup {
  return 'items' in entry
}

const SIDEBAR_ENTRIES: SidebarEntry[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutGrid },
  {
    label: 'People',
    icon: Users,
    items: [
      { to: '/employees', label: 'Employees', icon: Users, permission: 'manageEmployees' },
      { to: '/departments', label: 'Departments', icon: Building2, permission: 'manageEmployees' },
      { to: '/org-chart', label: 'Org chart', icon: GitBranch, permission: 'manageEmployees' },
      { to: '/invitations', label: 'Invitations', icon: Mail, permission: 'manageEmployees' },
    ],
  },
  {
    label: 'Leave',
    icon: Sun,
    items: [
      { to: '/leave', label: 'My leave', icon: Sun, end: true },
      { to: '/leave/approvals', label: 'Leave approvals', icon: CheckCircle, permission: 'approveRequests' },
      { to: '/leave/types', label: 'Leave types', icon: ClipboardList, permission: 'manageEmployees' },
    ],
  },
  {
    label: 'Attendance',
    icon: Clock,
    items: [
      { to: '/attendance', label: 'My attendance', icon: Clock, end: true },
      { to: '/attendance/day', label: 'Attendance day view', icon: List, permission: 'manageEmployees' },
      { to: '/attendance/approvals', label: 'Attendance approvals', icon: CheckSquare, permission: 'approveRequests' },
      { to: '/attendance/settings', label: 'Attendance settings', icon: Settings },
    ],
  },
  {
    label: 'Expenses',
    icon: Receipt,
    items: [
      { to: '/expenses', label: 'My expenses', icon: Wallet, end: true },
      { to: '/expenses/manager-approvals', label: 'Expense approvals', icon: CheckCircle, permission: 'approveExpenses' },
      { to: '/expenses/admin', label: 'Admin expenses', icon: Banknote, permission: 'manageEmployees' },
      { to: '/expenses/types', label: 'Expense types', icon: ClipboardList, permission: 'manageEmployees' },
    ],
  },
  {
    label: 'Payroll',
    icon: Banknote,
    items: [
      { to: '/my-payroll', label: 'My payroll', icon: Wallet },
      { to: '/salary-components', label: 'Salary components', icon: Coins, permission: 'manageEmployees' },
      { to: '/payroll', label: 'Payroll runs', icon: Banknote, permission: 'manageEmployees' },
      { to: '/payroll-settings', label: 'Payroll settings', icon: Settings, permission: 'manageEmployees' },
    ],
  },
  { to: '/holidays', label: 'Holidays', icon: Calendar },
]

const EXPANDED_GROUPS_STORAGE_KEY = 'sidebar-expanded-groups'

function findGroupLabelForPath(pathname: string): string | undefined {
  let matchedLabel: string | undefined
  let matchedLength = 0
  for (const entry of SIDEBAR_ENTRIES) {
    if (!isNavGroup(entry)) continue
    for (const item of entry.items) {
      const isMatch = pathname === item.to || pathname.startsWith(`${item.to}/`)
      if (isMatch && item.to.length > matchedLength) {
        matchedLabel = entry.label
        matchedLength = item.to.length
      }
    }
  }
  return matchedLabel
}

function readStoredExpandedGroups(): Set<string> {
  try {
    const stored = sessionStorage.getItem(EXPANDED_GROUPS_STORAGE_KEY)
    return new Set<string>(stored ? (JSON.parse(stored) as string[]) : [])
  } catch {
    return new Set<string>()
  }
}

const navLinkClassName =
  (isCollapsed: boolean, isChild = false) =>
  ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl py-2 text-sm transition-colors ${
      isCollapsed ? 'w-10 shrink-0 justify-center self-center px-0' : isChild ? 'py-2 pl-8 pr-3' : 'px-3'
    } ${isActive ? 'bg-active-pill-bg font-medium text-active-pill-ink shadow-sm' : 'text-ink-2 hover:bg-sidebar-hover'}`

const NON_WORKING_STATUSES: Partial<Record<AttendanceStatus, true>> = {
  WEEK_OFF: true,
  HOLIDAY: true,
  ON_LEAVE: true,
}

function CompactCheckIn() {
  const month = toMonthKey(new Date())
  const { data, isPending } = useMyMonth(month)
  const { data: settingsData } = useAttendanceSettings()
  const checkIn = useCheckIn()
  const checkOut = useCheckOut()
  const [now, setNow] = useState(() => Date.now())
  const [showPopover, setShowPopover] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const popoverRef = useRef<HTMLDivElement>(null)
  const confirmRef = useRef<HTMLDivElement>(null)
  const [stateAnnounce, setStateAnnounce] = useState('')

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) setShowPopover(false)
      if (confirmRef.current && !confirmRef.current.contains(event.target as Node)) setShowConfirm(false)
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') { setShowPopover(false); setShowConfirm(false) }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  if (isPending) return <Spinner size="sm" />

  const today = data?.days.find((day) => day.date === todayDateKey())
  if (!today) return null

  const isNonWorking = today.status !== null && NON_WORKING_STATUSES[today.status]
  if (isNonWorking) return null

  const expectedMinutes = settingsData?.settings?.fullDayMinutes ?? null
  const activeMutation = checkOut.isPending || checkOut.isError ? checkOut : checkIn
  const punchError = activeMutation.isError ? errorMessage(activeMutation.error, 'Failed') : ''

  // --- DONE state ---
  if (today.checkInAt && today.checkOutAt) {
    return (
      <div
        className="flex h-[34px] items-center gap-1.5 rounded-full border border-border bg-canvas px-3 transition-all"
        role="status"
      >
        <Check className="h-3.5 w-3.5 text-success" />
        <span className="text-xs font-medium tabular-nums text-muted">
          Done <span className="text-ink-2">· {formatWorkedMinutes(today.workedMinutes)}</span>
        </span>
      </div>
    )
  }

  // --- WORKING state ---
  if (today.checkInAt) {
    const elapsedSeconds = Math.max(0, Math.floor((now - new Date(today.checkInAt).getTime()) / 1000))
    const elapsedMinutes = Math.floor(elapsedSeconds / 60)
    const hours = Math.floor(elapsedMinutes / 60)
    const minutes = elapsedMinutes % 60
    const seconds = elapsedSeconds % 60
    const progressPercent = expectedMinutes && expectedMinutes > 0
      ? Math.min(100, Math.round((elapsedMinutes / expectedMinutes) * 100))
      : null
    const workedLabel = `${hours}h ${String(minutes).padStart(2, '0')}m`

    function handleCheckOut() {
      setShowConfirm(false)
      setShowPopover(false)
      checkOut.mutate(undefined, {
        onSuccess: () => setStateAnnounce('Checked out'),
      })
    }

    return (
      <div className="relative flex items-center gap-2">
        <div className="relative flex h-[34px] items-center overflow-hidden rounded-full border border-success/20 bg-success-bg/40 transition-all">
          {/* Progress line along bottom */}
          {progressPercent !== null && (
            <div className="absolute inset-x-0 bottom-0 h-[2px] bg-success/10">
              <div
                className={`h-full transition-all duration-1000 ${progressPercent >= 100 ? 'bg-success' : 'bg-success/50'}`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          )}

          {/* Status / timer segment */}
          <button
            type="button"
            onClick={() => { setShowPopover((p) => !p); setShowConfirm(false) }}
            className="flex items-center gap-1.5 px-3 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-1 rounded-l-full"
            aria-label={`Working for ${workedLabel}. Click for details.`}
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success/60 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
            </span>
            <span className="hidden text-xs font-medium text-success sm:inline">Working</span>
            <span className="text-xs font-semibold tabular-nums text-success">
              {workedLabel}
            </span>
            <span className="text-[10px] tabular-nums text-success/60">
              :{String(seconds).padStart(2, '0')}
            </span>
          </button>

          {/* Divider */}
          <div className="h-4 w-px bg-success/20" />

          {/* Check-out action segment */}
          <div className="relative" ref={confirmRef}>
            <button
              type="button"
              disabled={checkOut.isPending}
              onClick={() => setShowConfirm((c) => !c)}
              className="flex items-center gap-1 rounded-r-full px-2.5 py-1 text-xs font-medium text-success/70 transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-1 disabled:opacity-50"
              aria-label="Check out"
            >
              {checkOut.isPending ? <Spinner size="sm" /> : <LogOut className="h-3.5 w-3.5" />}
            </button>

            {/* Confirm popover */}
            {showConfirm && (
              <div className="absolute right-0 top-full z-30 mt-2 w-56 rounded-xl border border-border bg-panel p-3 shadow-lg">
                <p className="mb-2 text-sm text-ink">
                  Check out now? You've worked <span className="font-semibold">{workedLabel}</span>.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={checkOut.isPending}
                    onClick={handleCheckOut}
                    className="flex-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-on-primary hover:bg-primary-hover disabled:opacity-50"
                  >
                    {checkOut.isPending ? 'Checking out…' : 'Confirm'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowConfirm(false)}
                    className="flex-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-ink-2 hover:bg-row-hover"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Details popover */}
        {showPopover && (
          <div ref={popoverRef} className="absolute right-0 top-full z-30 mt-2 w-64 rounded-xl border border-border bg-panel p-4 shadow-lg">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-medium text-muted">Checked in</span>
              <span className="text-sm font-medium text-ink">{formatClockTime(today.checkInAt)}</span>
            </div>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-medium text-muted">Worked so far</span>
              <span className="text-sm font-semibold tabular-nums text-ink">{workedLabel}</span>
            </div>
            {expectedMinutes && (
              <>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-medium text-muted">Expected</span>
                  <span className="text-sm text-ink-2">{formatWorkedMinutes(expectedMinutes)}</span>
                </div>
                <div className="mb-3 h-2 overflow-hidden rounded-full bg-border">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${progressPercent! >= 100 ? 'bg-success' : 'bg-primary/60'}`}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </>
            )}
            <button
              type="button"
              disabled={checkOut.isPending}
              onClick={() => { setShowPopover(false); setShowConfirm(true) }}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-ink-2 hover:bg-row-hover disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Check out
            </button>
          </div>
        )}

        {punchError && <span className="text-xs text-error">{punchError}</span>}
        <span className="sr-only" aria-live="polite">{stateAnnounce}</span>
      </div>
    )
  }

  // --- NOT CHECKED IN state ---
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        disabled={checkIn.isPending}
        onClick={() => {
          checkIn.mutate(undefined, {
            onSuccess: () => setStateAnnounce('Checked in'),
          })
        }}
        className="flex h-[34px] items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-medium text-on-primary shadow-sm transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-1 disabled:opacity-50"
        aria-label="Check in to start your day"
      >
        {checkIn.isPending ? <Spinner size="sm" /> : <LogIn className="h-3.5 w-3.5" />}
        <span>Check in</span>
      </button>
      {punchError && <span className="text-xs text-error">{punchError}</span>}
      <span className="sr-only" aria-live="polite">{stateAnnounce}</span>
    </div>
  )
}

const THEME_OPTIONS: { value: Theme; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
]


function SidebarThemeSwitcher({ isCollapsed }: { isCollapsed: boolean }) {
  const { theme, setTheme } = useTheme()
  const [popoverOpen, setPopoverOpen] = useState(false)
  const popoverRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!popoverOpen) return
    function handleOutside(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) setPopoverOpen(false)
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setPopoverOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [popoverOpen])

  function handleKeyDown(e: React.KeyboardEvent) {
    const values: Theme[] = ['light', 'dark', 'system']
    const idx = values.indexOf(theme)
    let next = -1
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % 3
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx + 2) % 3
    if (next >= 0) { e.preventDefault(); setTheme(values[next]) }
  }

  function renderRadioGroup(orientation: 'horizontal' | 'vertical', onSelect?: () => void) {
    return (
      <div
        role="radiogroup"
        aria-label="Appearance"
        onKeyDown={handleKeyDown}
        className={orientation === 'horizontal'
          ? 'flex gap-0.5 rounded-xl bg-sidebar-hover p-1'
          : 'flex flex-col gap-0.5'}
      >
        {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
          const selected = theme === value
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => { setTheme(value); onSelect?.() }}
              className={orientation === 'horizontal'
                ? `flex flex-1 items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-xs font-medium transition-colors ${
                    selected
                      ? 'bg-active-pill-bg text-active-pill-ink shadow-sm'
                      : 'text-muted hover:text-ink-2'
                  }`
                : `flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors ${
                    selected
                      ? 'bg-active-pill-bg font-medium text-active-pill-ink shadow-sm'
                      : 'text-ink-2 hover:bg-sidebar-hover'
                  }`}
            >
              <Icon className={orientation === 'horizontal' ? 'h-3.5 w-3.5' : 'h-4 w-4 shrink-0'} />
              {label}
            </button>
          )
        })}
      </div>
    )
  }

  if (isCollapsed) {
    const CurrentIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor
    return (
      <div className="relative self-center" ref={popoverRef}>
        <button
          type="button"
          onClick={() => setPopoverOpen((p) => !p)}
          aria-label={`Appearance: ${theme}`}
          className="flex w-10 items-center justify-center rounded-xl py-2 text-ink-2 transition-colors hover:bg-sidebar-hover"
        >
          <CurrentIcon className="h-4 w-4 shrink-0" />
        </button>
        {popoverOpen && (
          <div className="absolute left-full top-0 z-20 ml-2 min-w-44 rounded-xl border border-border bg-panel p-2 shadow-lg">
            <p className="px-3 pb-1 pt-1 text-xs font-semibold uppercase tracking-wide text-muted">
              Appearance
            </p>
            {renderRadioGroup('vertical', () => setPopoverOpen(false))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="px-3">
      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
        Appearance
      </p>
      {renderRadioGroup('horizontal')}
    </div>
  )
}

function AvatarMenu({
  initials,
  userName,
  userEmail,
  onSignOut,
}: {
  initials: string
  userName: string
  userEmail: string
  onSignOut: () => void
}) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setIsOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-ink hover:ring-2 hover:ring-accent/30"
        aria-label="User menu"
      >
        {initials || '?'}
      </button>
      {isOpen && (
        <div className="absolute right-0 z-20 mt-2 w-56 rounded-xl border border-border bg-panel py-1 shadow-lg">
          <div className="border-b border-border px-4 py-3">
            <p className="text-sm font-medium text-ink">{userName}</p>
            <p className="text-xs text-muted">{userEmail}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsOpen(false)
              onSignOut()
            }}
            className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-ink-2 hover:bg-row-hover"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}

const BOTTOM_NAV_TABS: { to: string; label: string; icon: LucideIcon; match?: string[] }[] = [
  { to: '/dashboard', label: 'Home', icon: LayoutGrid },
  { to: '/attendance', label: 'Attendance', icon: Clock },
  { to: '/leave', label: 'Leave', icon: Sun },
  { to: '/expenses', label: 'Expenses', icon: Wallet },
]

function BottomNav({ onMoreTap }: { onMoreTap: () => void }) {
  const { pathname } = useLocation()
  const isMobile = useMediaQuery('(max-width: 639px)')
  if (!isMobile) return null

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 flex items-stretch justify-around border-t border-border bg-panel"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {BOTTOM_NAV_TABS.map(({ to, label, icon: Icon }) => {
        const isActive = pathname === to || pathname.startsWith(`${to}/`)
        return (
          <NavLink
            key={to}
            to={to}
            className={`flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 text-[10px] transition-colors ${
              isActive ? 'font-semibold text-primary' : 'text-muted'
            }`}
          >
            <Icon className="h-5 w-5" />
            {label}
          </NavLink>
        )
      })}
      <button
        type="button"
        onClick={onMoreTap}
        className="flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 text-[10px] text-muted transition-colors"
      >
        <Ellipsis className="h-5 w-5" />
        More
      </button>
    </nav>
  )
}

type OrgStatus = 'loading' | 'loaded' | 'error' | 'empty'

export function AppLayout() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const queryClient = useQueryClient()
  const { data: session } = authClient.useSession()
  const { canManageEmployees, canApproveRequests } = useActiveMemberRole()
  const { data: pendingManagerExpensesData } = usePendingManagerExpenses()
  const canApproveExpenses = (pendingManagerExpensesData?.expenseRequests.length ?? 0) > 0
  const [organizationName, setOrganizationName] = useState('')
  const [orgStatus, setOrgStatus] = useState<OrgStatus>('loading')
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(readStoredExpandedGroups)
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

  useEffect(() => { setIsDrawerOpen(false) }, [pathname])
  useEffect(() => { if (isDesktop) setIsDrawerOpen(false) }, [isDesktop])

  useEffect(() => {
    if (!isDrawerOpen) return
    document.body.style.overflow = 'hidden'
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setIsDrawerOpen(false)
    }
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', handleEscape)
    }
  }, [isDrawerOpen])

  const effectiveCollapsed = isDesktop && isSidebarCollapsed

  const activeGroupLabel = findGroupLabelForPath(pathname)

  useEffect(() => {
    if (!activeGroupLabel) return
    setExpandedGroups((current) =>
      current.has(activeGroupLabel) ? current : new Set(current).add(activeGroupLabel),
    )
  }, [activeGroupLabel])

  useEffect(() => {
    try {
      sessionStorage.setItem(EXPANDED_GROUPS_STORAGE_KEY, JSON.stringify([...expandedGroups]))
    } catch {
      // Private-mode / storage-disabled browsers: expansion just doesn't persist.
    }
  }, [expandedGroups])

  const userId = session?.user.id

  useEffect(() => {
    if (!session) return
    const controller = new AbortController()
    const fetchOptions = { signal: controller.signal }
    setOrgStatus('loading')

    async function loadOrganization() {
      try {
        let activeOrganizationId = session!.session.activeOrganizationId
        if (!activeOrganizationId) {
          const { data: organizations } = await authClient.organization.list({ fetchOptions })
          if (!organizations || organizations.length === 0) {
            setOrgStatus('empty')
            return
          }
          const { error: setActiveError } = await authClient.organization.setActive({
            organizationId: organizations[0].id,
            fetchOptions,
          })
          if (setActiveError) {
            setOrgStatus('error')
            return
          }
          activeOrganizationId = organizations[0].id
        }

        const { data, error } = await authClient.organization.getFullOrganization({ fetchOptions })
        if (error || !data) {
          setOrgStatus('error')
          return
        }
        setOrganizationName(data.name)
        setOrgStatus('loaded')
      } catch {
        if (controller.signal.aborted) return
        setOrgStatus('error')
      }
    }

    loadOrganization()
    return () => {
      controller.abort()
    }
  }, [userId])

  if (!session) return null

  async function handleSignOut() {
    await queryClient.cancelQueries({ queryKey: ['active-member'] })
    await authClient.signOut()
    navigate('/login', { replace: true })
  }

  const permissionFlags: Record<NavPermission, boolean> = {
    manageEmployees: canManageEmployees,
    approveRequests: canApproveRequests,
    approveExpenses: canApproveExpenses,
  }
  const isItemVisible = (item: NavItem) => !item.permission || permissionFlags[item.permission]

  const visibleEntries = SIDEBAR_ENTRIES.flatMap<SidebarEntry>((entry) => {
    if (!isNavGroup(entry)) return isItemVisible(entry) ? [entry] : []
    const visibleItems = entry.items.filter(isItemVisible)
    return visibleItems.length > 0 ? [{ ...entry, items: visibleItems }] : []
  })

  function renderNavLink(item: NavItem, isChild: boolean, isIconOnly = effectiveCollapsed) {
    const { to, label, icon: Icon, end } = item
    return (
      <NavLink
        key={to}
        to={to}
        end={end}
        className={navLinkClassName(isIconOnly, isChild)}
        title={isIconOnly ? label : undefined}
      >
        <Icon className="h-4 w-4 shrink-0" />
        {!isIconOnly && label}
      </NavLink>
    )
  }

  function toggleGroup(label: string) {
    setExpandedGroups((current) => {
      const next = new Set(current)
      if (!next.delete(label)) next.add(label)
      return next
    })
  }

  const initials = session.user.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')

  const orgMonogram = organizationName
    ? organizationName.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')
    : ''

  const sidebarContent = (
    <>
      <div className={`flex items-center gap-2.5 px-2 ${effectiveCollapsed ? 'justify-center' : ''}`}>
        {orgStatus === 'loaded' && orgMonogram && (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-bold text-on-primary">
            {orgMonogram}
          </span>
        )}
        {!effectiveCollapsed && (
          <div className="min-w-0 flex-1">
            {orgStatus === 'loaded' && (
              <p className="truncate text-sm font-semibold text-ink">{organizationName}</p>
            )}
            {orgStatus === 'loading' && <p className="text-sm text-muted">Loading…</p>}
            {orgStatus === 'error' && <p className="text-sm text-error">Error</p>}
            {orgStatus === 'empty' && <p className="text-sm text-muted">No org</p>}
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted">HRM</p>
          </div>
        )}
        {/* Desktop: collapse toggle */}
        {isDesktop && (
          <button
            type="button"
            onClick={() => setIsSidebarCollapsed((current) => !current)}
            aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-sidebar-hover hover:text-ink-2"
          >
            {isSidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
        {/* Mobile/tablet: close drawer */}
        {!isDesktop && (
          <button
            type="button"
            onClick={() => setIsDrawerOpen(false)}
            aria-label="Close menu"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-sidebar-hover hover:text-ink-2"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <nav className="flex flex-1 flex-col gap-1">
        {effectiveCollapsed
          ? visibleEntries.map((entry) => {
              if (!isNavGroup(entry)) return renderNavLink(entry, false)
              const GroupIcon = entry.icon
              const hasActiveChild = activeGroupLabel === entry.label
              return (
                <div key={entry.label} className="group relative self-center">
                  <button
                    type="button"
                    aria-label={entry.label}
                    className={`flex w-10 items-center justify-center rounded-xl py-2 transition-colors ${
                      hasActiveChild
                        ? 'bg-active-pill-bg text-active-pill-ink shadow-sm'
                        : 'text-ink-2 hover:bg-sidebar-hover'
                    }`}
                  >
                    <GroupIcon className="h-4 w-4 shrink-0" />
                  </button>
                  <div className="absolute left-full top-0 z-20 ml-2 hidden min-w-52 flex-col gap-1 rounded-xl border border-border bg-panel p-2 shadow-lg group-focus-within:flex group-hover:flex">
                    <p className="px-3 pb-1 pt-1 text-xs font-semibold uppercase tracking-wide text-muted">
                      {entry.label}
                    </p>
                    {entry.items.map((item) => renderNavLink(item, false, false))}
                  </div>
                </div>
              )
            })
          : visibleEntries.map((entry) => {
              if (!isNavGroup(entry)) return renderNavLink(entry, false)
              const isExpanded = expandedGroups.has(entry.label)
              const hasActiveChild = activeGroupLabel === entry.label
              return (
                <div key={entry.label} className="flex flex-col">
                  <button
                    type="button"
                    onClick={() => toggleGroup(entry.label)}
                    aria-expanded={isExpanded}
                    className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm transition-colors hover:bg-sidebar-hover ${
                      hasActiveChild ? 'font-semibold text-ink' : 'font-medium text-ink-2'
                    }`}
                  >
                    {entry.label}
                    <ChevronRight
                      className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                        isExpanded ? 'rotate-90' : 'rotate-0'
                      }`}
                    />
                  </button>
                  <div
                    className={`grid transition-[grid-template-rows] duration-200 ${
                      isExpanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                    }`}
                  >
                    <div className="flex flex-col gap-1 overflow-hidden">
                      {entry.items.map((item) => renderNavLink(item, true))}
                    </div>
                  </div>
                </div>
              )
            })}
        <SidebarThemeSwitcher isCollapsed={effectiveCollapsed} />
      </nav>
    </>
  )

  return (
    <div className="flex min-h-dvh bg-canvas">
      {/* Drawer backdrop (< lg only) */}
      {isDrawerOpen && !isDesktop && (
        <div
          className="fixed inset-0 z-40 bg-ink/40"
          onClick={() => setIsDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar — static on desktop, off-canvas drawer on mobile/tablet */}
      <aside
        className={
          isDesktop
            ? `flex shrink-0 flex-col gap-6 bg-sidebar py-6 transition-[width] ${
                effectiveCollapsed ? 'w-20 overflow-visible px-2' : 'w-64 overflow-y-auto px-4'
              }`
            : `fixed inset-y-0 left-0 z-50 flex w-72 flex-col gap-6 bg-sidebar px-4 py-6 overflow-y-auto transition-transform duration-300 ${
                isDrawerOpen ? 'translate-x-0' : '-translate-x-full'
              }`
        }
        style={!isDesktop ? { paddingLeft: 'max(1rem, env(safe-area-inset-left))' } : undefined}
      >
        {sidebarContent}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <header className="flex items-center gap-3 border-b border-border bg-panel px-4 py-3 lg:gap-4 lg:px-6">
          {/* Hamburger — mobile/tablet only */}
          {!isDesktop && (
            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              aria-label="Open menu"
              className="shrink-0 rounded-lg p-2 text-ink-2 hover:bg-row-hover"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}

          {/* Company name — mobile/tablet only */}
          {!isDesktop && (
            <p className="min-w-0 truncate text-sm font-semibold text-ink">
              {orgStatus === 'loaded' ? organizationName : 'HRM'}
            </p>
          )}

          {/* Search — desktop only (not functional yet) */}
          {isDesktop && (
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-border bg-canvas px-4 py-1.5 text-ink-2 max-w-md">
              <Search className="h-4 w-4 shrink-0 text-muted" />
              <input
                type="text"
                placeholder="Search..."
                className="w-full bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
                readOnly
              />
            </div>
          )}

          {/* Spacer on mobile/tablet */}
          {!isDesktop && <div className="flex-1" />}

          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
            <CompactCheckIn />
            <button
              type="button"
              aria-label="Notifications"
              className="rounded-full p-2 text-ink-2 hover:bg-row-hover"
            >
              <Bell className="h-5 w-5" />
            </button>
            <AvatarMenu
              initials={initials}
              userName={session.user.name}
              userEmail={session.user.email}
              onSignOut={handleSignOut}
            />
          </div>
        </header>

        {/* Main content */}
        <main className="min-w-0 flex-1 overflow-y-auto p-4 pb-20 sm:p-6 sm:pb-6">
          <div className="rounded-2xl border border-border bg-panel p-4 shadow-sm sm:p-6">
            <Outlet />
          </div>
        </main>

        {/* Bottom navigation — mobile only (< 640) */}
        <BottomNav onMoreTap={() => setIsDrawerOpen(true)} />
      </div>
    </div>
  )
}
