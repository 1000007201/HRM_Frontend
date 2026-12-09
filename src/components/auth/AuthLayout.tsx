import { useEffect, useState, type ReactNode } from 'react'
import { CalendarCheck, Clock, Monitor, Moon, Shield, Sun, Wallet } from 'lucide-react'
import { useTheme, type Theme } from '../../lib/theme'

const PRODUCT_NAME = 'HRM Portal'
const TAGLINE = 'People, attendance, leave and payroll — in one place.'
const DEFAULT_HEADLINE = 'Your whole team, from check-in to payslip.'

const BENEFITS = [
  { icon: Clock, text: 'Attendance & leave' },
  { icon: Wallet, text: 'Payroll & PF' },
  { icon: Shield, text: 'Self-service' },
] as const

const TOPO_SVG = (() => {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" fill="none" stroke="#E0A878">' +
    '<circle cx="140" cy="180" r="55" stroke-width=".8"/>' +
    '<circle cx="140" cy="180" r="95" stroke-width=".6"/>' +
    '<circle cx="140" cy="180" r="140" stroke-width=".4"/>' +
    '<circle cx="310" cy="70" r="40" stroke-width=".8"/>' +
    '<circle cx="310" cy="70" r="80" stroke-width=".6"/>' +
    '<circle cx="310" cy="70" r="120" stroke-width=".4"/>' +
    '<circle cx="50" cy="340" r="45" stroke-width=".7"/>' +
    '<circle cx="50" cy="340" r="85" stroke-width=".5"/>' +
    '<circle cx="340" cy="310" r="30" stroke-width=".8"/>' +
    '<circle cx="340" cy="310" r="65" stroke-width=".5"/>' +
    '</svg>'
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
})()

const TOPO_STYLE: React.CSSProperties = { backgroundImage: TOPO_SVG, backgroundSize: '400px 400px' }

interface AuthLayoutProps {
  children: ReactNode
  headline?: string
}

/* ── Demo cards (decorative, static data) ────────────────────────────── */

function useElapsedTime() {
  const [elapsed, setElapsed] = useState(4 * 3600 + 23 * 60 + 15)
  useEffect(() => {
    const id = setInterval(() => setElapsed((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [])
  const h = Math.floor(elapsed / 3600)
  const m = Math.floor((elapsed % 3600) / 60)
  return { display: `${h}h ${String(m).padStart(2, '0')}m`, fraction: Math.min(elapsed / (8 * 3600), 1) }
}

function CheckInCard() {
  const { display, fraction } = useElapsedTime()
  return (
    <div className="w-56 rounded-xl border border-border bg-panel p-4 shadow-xl">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent/20 text-sm font-semibold text-primary">
          RS
        </div>
        <div>
          <p className="text-sm font-medium text-ink">Checked in</p>
          <p className="text-xs text-muted">9:12 AM</p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between text-xs">
        <span className="font-mono text-ink-2">{display}</span>
        <span className="text-muted">/ 8h</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-border">
        <div
          className="h-full rounded-full bg-success transition-[width] duration-1000"
          style={{ width: `${(fraction * 100).toFixed(1)}%` }}
        />
      </div>
    </div>
  )
}

function LeaveBalanceCard() {
  return (
    <div className="w-52 rounded-xl border border-border bg-panel p-4 shadow-xl">
      <p className="mb-3 text-sm font-medium text-ink">Leave balance</p>
      <div className="flex gap-2">
        {([['Casual', 8], ['Sick', 5], ['Earned', 12]] as const).map(([label, count]) => (
          <div key={label} className="flex-1 rounded-lg bg-canvas px-2 py-1.5 text-center">
            <p className="text-lg font-semibold text-primary">{count}</p>
            <p className="text-[10px] text-muted">{label}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function PayslipCard() {
  return (
    <div className="w-48 rounded-xl border border-border bg-panel p-4 shadow-xl">
      <p className="text-sm font-medium text-ink">November payslip</p>
      <p className="mt-1 text-xl font-bold text-ink">₹ 48,250</p>
      <span className="mt-2 inline-block rounded-full bg-success-bg px-2 py-0.5 text-xs font-medium text-success">
        Paid on 1 Dec
      </span>
    </div>
  )
}

function ApprovalToast() {
  return (
    <div className="rounded-lg border border-success/40 bg-success-bg px-3 py-2 shadow-md">
      <p className="text-sm font-medium text-success">Leave approved ✓</p>
    </div>
  )
}

function ProductPreview() {
  const cards = [
    { cls: 'left-0 top-0 z-30', rotate: -3, delay: 300, node: <CheckInCard /> },
    { cls: 'right-0 top-[18%] z-20', rotate: 2.5, delay: 450, node: <LeaveBalanceCard /> },
    { cls: 'left-[10%] bottom-0 z-10', rotate: -2, delay: 600, node: <PayslipCard /> },
    { cls: 'right-[5%] top-[55%] z-40', rotate: 1, delay: 750, node: <ApprovalToast /> },
  ]
  return (
    <div className="relative mx-auto h-[320px] w-full max-w-[400px]">
      {cards.map((card, i) => (
        <div key={i} className={`absolute ${card.cls}`} style={{ transform: `rotate(${card.rotate}deg)` }}>
          <div className="auth-card-enter" style={{ animationDelay: `${card.delay}ms` }}>
            {card.node}
          </div>
        </div>
      ))}
    </div>
  )
}

/* ── Theme toggle ────────────────────────────────────────────────────── */

const THEME_OPTIONS: { value: Theme; icon: typeof Sun; label: string }[] = [
  { value: 'light', icon: Sun, label: 'Light' },
  { value: 'dark', icon: Moon, label: 'Dark' },
  { value: 'system', icon: Monitor, label: 'System' },
]

function AuthThemeToggle() {
  const { theme, setTheme } = useTheme()
  return (
    <div className="flex gap-0.5 rounded-lg border border-border bg-panel p-0.5" role="radiogroup" aria-label="Appearance">
      {THEME_OPTIONS.map(({ value, icon: Icon, label }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={theme === value}
          aria-label={label}
          onClick={() => setTheme(value)}
          className={`rounded-md p-1.5 transition-colors ${
            theme === value ? 'bg-row-hover text-primary' : 'text-muted hover:text-ink-2'
          }`}
        >
          <Icon className="h-3.5 w-3.5" />
        </button>
      ))}
    </div>
  )
}

/* ── Layout ───────────────────────────────────────────────────────────── */

export function AuthLayout({ children, headline = DEFAULT_HEADLINE }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* ── Desktop brand panel (lg+) ──────────────────────────────── */}
      <div className="relative hidden lg:flex lg:w-[45%] flex-col overflow-hidden bg-gradient-to-br from-[#1A0F08] via-[#3D2517] to-[#7A5030] p-10">
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={TOPO_STYLE} />

        <div className="relative z-10">
          <div className="flex items-center gap-2.5">
            <CalendarCheck className="h-7 w-7 text-[#E0A878]" />
            <span className="text-xl font-bold tracking-tight text-white">{PRODUCT_NAME}</span>
          </div>
          <h2 className="mt-6 max-w-sm text-[1.75rem] font-bold leading-tight text-white/95">
            {headline}
          </h2>
          <p className="mt-2 max-w-xs text-sm leading-relaxed text-white/50">{TAGLINE}</p>
        </div>

        <div className="relative z-10 my-auto py-6" aria-hidden="true">
          <ProductPreview />
        </div>

        <div className="relative z-10">
          <div className="flex flex-wrap gap-2">
            {BENEFITS.map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
                <Icon className="h-3.5 w-3.5 text-[#E0A878]" />
                <span className="text-xs font-medium text-white/80">{text}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-white/30">
            &copy; {new Date().getFullYear()} {PRODUCT_NAME}
          </p>
        </div>
      </div>

      {/* ── Tablet brand band (sm → lg) ────────────────────────────── */}
      <div className="relative hidden overflow-hidden sm:block lg:hidden bg-gradient-to-r from-[#1A0F08] via-[#3D2517] to-[#7A5030] px-8 py-8">
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={TOPO_STYLE} />
        <div className="relative z-10 flex items-start gap-6">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2.5">
              <CalendarCheck className="h-6 w-6 text-[#E0A878]" />
              <span className="text-lg font-bold tracking-tight text-white">{PRODUCT_NAME}</span>
            </div>
            <h2 className="mt-3 text-xl font-bold leading-snug text-white/95">{headline}</h2>
          </div>
          <div className="shrink-0" aria-hidden="true">
            <div className="auth-card-enter" style={{ transform: 'rotate(2deg)', animationDelay: '300ms' }}>
              <CheckInCard />
            </div>
          </div>
        </div>
      </div>

      {/* ── Mobile brand header (< sm) ─────────────────────────────── */}
      <div className="sm:hidden bg-gradient-to-r from-[#1A0F08] via-[#3D2517] to-[#7A5030] px-5 py-5">
        <div className="flex items-center gap-2.5">
          <CalendarCheck className="h-5 w-5 text-[#E0A878]" />
          <span className="text-sm font-bold tracking-tight text-white">{PRODUCT_NAME}</span>
        </div>
        <p className="mt-2 text-sm font-medium leading-snug text-white/90">{headline}</p>
      </div>

      {/* ── Form panel ─────────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col bg-canvas">
        <div className="flex justify-end px-4 pt-2 sm:pt-3">
          <AuthThemeToggle />
        </div>
        <div className="flex flex-1 items-start justify-center px-5 py-6 sm:items-center sm:py-8">
          <div className="w-full max-w-[400px]">
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
