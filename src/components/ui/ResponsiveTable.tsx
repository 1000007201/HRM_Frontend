import type { ReactNode } from 'react'

interface ResponsiveTableProps {
  table: ReactNode
  cards: ReactNode
}

export function ResponsiveTable({ table, cards }: ResponsiveTableProps) {
  return (
    <>
      <div className="hidden md:block">{table}</div>
      <div className="flex flex-col gap-3 md:hidden">{cards}</div>
    </>
  )
}
