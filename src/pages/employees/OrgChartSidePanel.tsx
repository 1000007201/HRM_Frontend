import { Link } from 'react-router-dom'
import { ChevronRight, User, X } from 'lucide-react'
import type { FlatNode } from './orgChartHelpers'
import { getDeptColor, getInitials } from './orgChartHelpers'

interface Props {
  node: FlatNode
  flatNodes: Map<string, FlatNode>
  onSelectNode: (id: string) => void
  onClose: () => void
}

export function OrgChartSidePanel({ node, flatNodes, onSelectNode, onClose }: Props) {
  const manager = node.parentId ? flatNodes.get(node.parentId) : null
  const directReports = node.childIds.map((id) => flatNodes.get(id)).filter(Boolean) as FlatNode[]
  const initials = getInitials(node.fullName)
  const deptColor = node.departmentName ? getDeptColor(node.departmentName) : null

  return (
    <>
      {/* Mobile backdrop */}
      <div className="fixed inset-0 z-40 bg-black/20 md:hidden" onClick={onClose} />

      {/* Right panel on desktop, bottom sheet on mobile */}
      <div className="fixed inset-x-0 bottom-0 z-50 max-h-[60vh] overflow-y-auto rounded-t-2xl border-t border-border bg-panel p-5 shadow-xl md:inset-y-0 md:left-auto md:right-0 md:w-80 md:max-h-none md:rounded-t-none md:rounded-l-2xl md:border-l md:border-t-0">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 rounded-lg p-1 text-muted hover:bg-row-hover hover:text-ink-2"
          aria-label="Close panel"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Header */}
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-ink">
            {initials}
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-ink">{node.fullName}</h3>
            {node.designation && <p className="truncate text-sm text-muted">{node.designation}</p>}
          </div>
        </div>

        {/* Info */}
        <div className="mb-4 flex flex-col gap-2">
          {node.departmentName && deptColor && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted">Department</span>
              <span
                className="rounded-full px-2 py-0.5 text-xs font-medium"
                style={{ backgroundColor: deptColor.bg, color: deptColor.text }}
              >
                {node.departmentName}
              </span>
            </div>
          )}
          {node.role === 'ADMIN' && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted">Role</span>
              <span className="rounded-full bg-role-pill-bg px-2 py-0.5 text-xs font-medium text-neutral-ink">
                Admin
              </span>
            </div>
          )}
        </div>

        {/* Manager */}
        {manager && (
          <div className="mb-3">
            <p className="mb-1 text-xs font-medium text-muted">Reports to</p>
            <button
              type="button"
              onClick={() => onSelectNode(manager.id)}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-row-hover"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent/60 text-[10px] font-semibold text-ink">
                {getInitials(manager.fullName)}
              </div>
              <span className="min-w-0 truncate text-sm text-ink">{manager.fullName}</span>
              <ChevronRight className="ml-auto h-3.5 w-3.5 shrink-0 text-muted" />
            </button>
          </div>
        )}

        {/* Direct reports */}
        {directReports.length > 0 && (
          <div className="mb-4">
            <p className="mb-1 text-xs font-medium text-muted">Direct reports ({directReports.length})</p>
            <div className="flex flex-col gap-0.5">
              {directReports.map((report) => (
                <button
                  key={report.id}
                  type="button"
                  onClick={() => onSelectNode(report.id)}
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-row-hover"
                >
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent/60 text-[10px] font-semibold text-ink">
                    {getInitials(report.fullName)}
                  </div>
                  <span className="min-w-0 truncate text-sm text-ink">{report.fullName}</span>
                  <ChevronRight className="ml-auto h-3.5 w-3.5 shrink-0 text-muted" />
                </button>
              ))}
            </div>
          </div>
        )}

        <Link
          to={`/employees/${node.id}`}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium text-primary hover:bg-row-hover"
        >
          <User className="h-4 w-4" />
          View profile
        </Link>
      </div>
    </>
  )
}
