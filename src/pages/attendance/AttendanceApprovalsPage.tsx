import { ApiError } from '../../lib/apiClient'
import { useApproveRegularization, usePendingRegularizations, useRejectRegularization } from '../../features/attendance/hooks'
import {
  describeRequestedChange,
  formatClockTime,
  formatDayLabel,
  statusClasses,
  statusLabel,
} from '../../features/attendance/display'
import type { PendingRegularization } from '../../features/attendance/types'
import { LoadingState } from '../../components/ui/Spinner'
import { DecisionActions } from '../../components/ui/DecisionActions'
import { ResponsiveTable } from '../../components/ui/ResponsiveTable'

function DecisionCard({ regularization }: { regularization: PendingRegularization }) {
  const approveRegularization = useApproveRegularization()
  const rejectRegularization = useRejectRegularization()

  return (
    <div className="rounded-xl border border-border bg-panel p-3">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-sm font-medium text-ink">{regularization.employee.fullName}</span>
        <span className="text-xs text-muted">{formatDayLabel(regularization.date)}</span>
      </div>
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusClasses(regularization.current.status)}`}>
          {statusLabel(regularization.current.status)}
        </span>
        <span className="text-xs text-muted">→</span>
        <span className="text-xs text-ink-2">{describeRequestedChange(regularization)}</span>
      </div>
      {regularization.reason && <p className="mb-2 text-xs text-muted">{regularization.reason}</p>}
      <DecisionActions
        requestId={regularization.id}
        approveMutation={approveRegularization}
        rejectMutation={rejectRegularization}
      />
    </div>
  )
}

function DecisionRow({ regularization }: { regularization: PendingRegularization }) {
  const approveRegularization = useApproveRegularization()
  const rejectRegularization = useRejectRegularization()

  return (
    <tr className="border-b border-border align-top last:border-0 hover:bg-row-hover">
      <td className="py-2 text-ink-2">{regularization.employee.fullName}</td>
      <td className="py-2 text-ink-2">{formatDayLabel(regularization.date)}</td>
      <td className="py-2">
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusClasses(regularization.current.status)}`}>
          {statusLabel(regularization.current.status)}
        </span>
        <p className="mt-1 text-xs text-muted">
          {formatClockTime(regularization.current.checkInAt)} / {formatClockTime(regularization.current.checkOutAt)}
        </p>
      </td>
      <td className="py-2 text-ink-2">
        {describeRequestedChange(regularization)}
        <p className="mt-1 text-xs text-muted">{regularization.type.replace('_', ' ').toLowerCase()}</p>
      </td>
      <td className="py-2 text-ink-2">{regularization.reason}</td>
      <td className="py-2 text-right">
        <DecisionActions
          requestId={regularization.id}
          approveMutation={approveRegularization}
          rejectMutation={rejectRegularization}
        />
      </td>
    </tr>
  )
}

export function AttendanceApprovalsPage() {
  const { data, isPending, isError, error } = usePendingRegularizations()

  if (isPending) {
    return <LoadingState />
  }

  if (isError) {
    if (error instanceof ApiError && error.status === 403) {
      return <p className="text-sm text-muted">You don't have access to attendance approvals.</p>
    }
    return <p className="text-sm text-error">Could not load pending regularizations. Please try again.</p>
  }

  return (
    <div>
      <h1 className="mb-6 text-lg font-semibold text-ink">Attendance approvals</h1>
      {data.regularizations.length === 0 ? (
        <p className="text-sm text-muted">No pending regularization requests.</p>
      ) : (
        <ResponsiveTable
          table={
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted">
                  <th className="py-2 font-medium">Requester</th>
                  <th className="py-2 font-medium">Date</th>
                  <th className="py-2 font-medium">Currently</th>
                  <th className="py-2 font-medium">Requested</th>
                  <th className="py-2 font-medium">Reason</th>
                  <th className="py-2 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {data.regularizations.map((regularization) => (
                  <DecisionRow key={regularization.id} regularization={regularization} />
                ))}
              </tbody>
            </table>
          }
          cards={
            data.regularizations.map((regularization) => (
              <DecisionCard key={regularization.id} regularization={regularization} />
            ))
          }
        />
      )}
    </div>
  )
}
