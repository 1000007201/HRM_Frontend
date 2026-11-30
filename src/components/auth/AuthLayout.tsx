import type { ReactNode } from 'react'
import { CalendarCheck, Clock, Shield, Wallet } from 'lucide-react'

const PRODUCT_NAME = 'HRM Portal'

const BENEFITS = [
  { icon: Clock, text: 'Attendance & leave tracking' },
  { icon: Wallet, text: 'Payroll with PF & ESI' },
  { icon: Shield, text: 'Employee self-service' },
] as const

interface AuthLayoutProps {
  children: ReactNode
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen">
      {/* Brand panel — desktop only */}
      <div className="relative hidden w-[45%] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#5F3F28] to-[#8A5D3B] p-10 text-white lg:flex">
        {/* Decorative pattern */}
        <div className="pointer-events-none absolute inset-0 opacity-[0.06]" style={{
          backgroundImage: 'radial-gradient(circle, #E0A878 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }} />

        <div className="relative z-10">
          <div className="mb-1 flex items-center gap-2.5">
            <CalendarCheck className="h-7 w-7 text-[#E0A878]" />
            <span className="text-xl font-bold tracking-tight">{PRODUCT_NAME}</span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/70">
            People, attendance, leave and payroll — in one place.
          </p>
        </div>

        <div className="relative z-10 space-y-4">
          {BENEFITS.map(({ icon: Icon, text }) => (
            <div key={text} className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10">
                <Icon className="h-4.5 w-4.5 text-[#E0A878]" />
              </div>
              <span className="text-sm font-medium text-white/90">{text}</span>
            </div>
          ))}
        </div>

        <p className="relative z-10 text-xs text-white/40">
          &copy; {new Date().getFullYear()} {PRODUCT_NAME}
        </p>
      </div>

      {/* Form panel */}
      <div className="flex flex-1 flex-col">
        {/* Mobile brand strip */}
        <div className="flex items-center gap-2 bg-gradient-to-r from-[#5F3F28] to-[#8A5D3B] px-5 py-3.5 lg:hidden">
          <CalendarCheck className="h-5 w-5 text-[#E0A878]" />
          <span className="text-sm font-bold tracking-tight text-white">{PRODUCT_NAME}</span>
        </div>

        <div className="flex flex-1 items-center justify-center bg-canvas px-5 py-10">
          <div className="w-full max-w-[400px]">
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
