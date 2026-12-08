import { createContext, memo, useContext } from 'react'
import { Handle, Position } from '@xyflow/react'
import type { Node, NodeProps } from '@xyflow/react'
import type { EmployeeRole } from '../../features/employees/types'

export interface OrgNodeData {
  [key: string]: unknown // React Flow requires Record<string, unknown> compat
  fullName: string
  initials: string
  designation: string | null
  role: EmployeeRole
  hasPortalAccess: boolean
  departmentName: string | null
  deptColor: { bg: string; text: string } | null
  reportCount: number
  isCollapsed: boolean
  hiddenCount: number
  isSelected: boolean
  isHighlighted: boolean
  isDimmed: boolean
}

export type OrgNode = Node<OrgNodeData, 'orgNode'>

export const OrgChartContext = createContext<{ onToggleCollapse: (id: string) => void }>({
  onToggleCollapse: () => {},
})

function OrgNodeCardInner({ id, data }: NodeProps<OrgNode>) {
  const { onToggleCollapse } = useContext(OrgChartContext)

  const border = data.isSelected
    ? 'border-primary ring-2 ring-primary/20'
    : data.isHighlighted
      ? 'border-accent'
      : 'border-border'

  return (
    <>
      <Handle type="target" position={Position.Top} style={{ opacity: 0 }} />
      <div
        className={`flex w-[220px] items-start gap-2.5 rounded-xl border bg-panel px-3 py-2.5 shadow-sm transition-all ${border}`}
        style={{ opacity: data.isDimmed ? 0.25 : 1 }}
      >
        {/* Avatar */}
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-ink">
          {data.initials}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          {/* Name + portal dot */}
          <div className="flex items-center gap-1.5">
            <span className="min-w-0 truncate text-sm font-semibold text-ink">{data.fullName}</span>
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${data.hasPortalAccess ? 'bg-success' : 'bg-border'}`}
              title={data.hasPortalAccess ? 'Has portal access' : 'No portal access'}
            />
          </div>

          {data.designation && <span className="truncate text-xs text-muted">{data.designation}</span>}

          {/* Tags row */}
          <div className="mt-0.5 flex flex-wrap items-center gap-1">
            {data.departmentName && data.deptColor && (
              <span
                className="rounded-full px-1.5 py-px text-[11px] font-medium leading-tight"
                style={{ backgroundColor: data.deptColor.bg, color: data.deptColor.text }}
              >
                {data.departmentName}
              </span>
            )}
            {data.role === 'ADMIN' && (
              <span className="rounded-full bg-role-pill-bg px-1.5 py-px text-[11px] font-medium leading-tight text-neutral-ink">
                Admin
              </span>
            )}
            {data.reportCount > 0 && (
              <span className="text-[11px] text-muted">
                {data.reportCount} report{data.reportCount !== 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>

        {/* Collapse toggle */}
        {data.reportCount > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onToggleCollapse(id)
            }}
            className="mt-0.5 flex h-5 shrink-0 items-center justify-center rounded bg-canvas px-1 text-[11px] font-medium text-muted hover:bg-row-hover hover:text-ink-2"
            aria-label={data.isCollapsed ? `Expand ${data.hiddenCount} hidden` : 'Collapse'}
          >
            {data.isCollapsed ? `+${data.hiddenCount}` : '−'}
          </button>
        )}
      </div>
      <Handle type="source" position={Position.Bottom} style={{ opacity: 0 }} />
    </>
  )
}

export const OrgNodeCard = memo(OrgNodeCardInner)
export const orgNodeTypes = { orgNode: OrgNodeCard }
