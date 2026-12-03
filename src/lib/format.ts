// @db.Date fields arrive as UTC midnight ("2026-01-26T00:00:00.000Z") — format
// in UTC or they render a day early west of Greenwich.
const calendarDateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

const dateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
})

export function formatDate(value: string | null): string {
  if (value === null) return '—'
  return calendarDateFormatter.format(new Date(value))
}

export function formatDateTime(value: string | null): string {
  if (value === null) return '—'
  return dateTimeFormatter.format(new Date(value))
}
