import type { InputHTMLAttributes, ReactNode } from 'react'

interface FormInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  errorMessage?: string
  icon?: ReactNode
  rightElement?: ReactNode
}

export function FormInput({ label, errorMessage, id, className, icon, rightElement, ...inputProps }: FormInputProps) {
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink-2">
        {label}
      </label>
      <div className="relative">
        {icon && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
            {icon}
          </span>
        )}
        <input
          id={id}
          className={`w-full rounded-md border px-3 py-2 text-ink-2 placeholder:text-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 sm:py-1.5 ${
            icon ? 'pl-10' : ''
          } ${rightElement ? 'pr-10' : ''} ${
            errorMessage ? 'border-error' : 'border-border'
          } ${className ?? ''}`}
          {...inputProps}
        />
        {rightElement && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2">
            {rightElement}
          </span>
        )}
      </div>
      {errorMessage && <p className="mt-1 text-sm text-error">{errorMessage}</p>}
    </div>
  )
}
