import { ApiError } from '../../lib/apiClient'
import { formatDate } from '../../lib/format'
import { useApproveLeaveRequest, usePendingLeaveRequests, useRejectLeaveRequest } from '../../features/leave/hooks'
import type { PendingLeaveRequest } from '../../features/leave/types'
import { LoadingState } from '../../components/ui/Spinner'
import { DecisionActions } from '../../components/ui/DecisionActions'
import { ResponsiveTable } from '../../components/ui/ResponsiveTable'

function DecisionRow({ leaveRequest }: { leaveRequest: PendingLeaveRequest }) {
  const approveLeaveRequest = useApproveLeaveRequest()
  const rejectLeaveRequest = useRejectLeaveRequest()

  return (
    <tr className="border-b border-border last:border-0 align-top hover:bg-row-hover">
      <td className="py-2 text-ink-2">{leaveRequest.employee.fullName}</td>
      <td className="py-2 text-ink-2">{leaveRequest.leaveType.name}</td>
      <td className="py-2 text-ink-2">
        {formatDate(leaveRequest.startDate)}
        {leaveRequest.startDate !== leaveRequest.endDate && ` – ${formatDate(leaveRequest.endDate)}`}
        {leaveRequest.isHalfDay && ' (half-day)'}
      </td>
      <td className="py-2 text-ink-2">{leaveRequest.workingDays}</td>
      <td className="py-2 text-ink-2">{leaveRequest.reason ?? '—'}</td>
      <td className="py-2 text-right">
        <DecisionActions
          requestId={leaveRequest.id}
          approveMutation={approveLeaveRequest}
          rejectMutation={rejectLeaveRequest}
        />
      </td>
    </tr>
  )
}

function DecisionCard({ leaveRequest }: { leaveRequest: PendingLeaveRequest }) {
  const approveLeaveRequest = useApproveLeaveRequest()
  const rejectLeaveRequest = useRejectLeaveRequest()

  return (
    <div className="rounded-xl border border-border bg-panel p-3">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-sm font-medium text-ink">{leaveRequest.employee.fullName}</span>
        <span className="text-xs text-muted">{leaveRequest.workingDays} day{String(leaveRequest.workingDays) !== '1' ? 's' : ''}</span>
      </div>
      <p className="text-xs text-ink-2">
        {leaveRequest.leaveType.name} · {formatDate(leaveRequest.startDate)}
        {leaveRequest.startDate !== leaveRequest.endDate && ` – ${formatDate(leaveRequest.endDate)}`}
        {leaveRequest.isHalfDay && ' (half-day)'}
      </p>
      {leaveRequest.reason && <p className="mt-1 text-xs text-muted">{leaveRequest.reason}</p>}
      <div className="mt-2">
        <DecisionActions
          requestId={leaveRequest.id}
          approveMutation={approveLeaveRequest}
          rejectMutation={rejectLeaveRequest}
        />
      </div>
    </div>
  )
}

export function LeaveApprovalsPage() {
  const { data, isPending, isError, error } = usePendingLeaveRequests()

  if (isPending) {
    return <LoadingState />
  }

  if (isError) {
    if (error instanceof ApiError && error.status === 403) {
      return <p className="text-sm text-muted">You don't have access to leave approvals.</p>
    }
    return <p className="text-sm text-error">Could not load pending leave requests. Please try again.</p>
  }

  return (
    <div>
      <h1 className="mb-6 text-lg font-semibold text-ink">Leave approvals</h1>
      {data.leaveRequests.length === 0 ? (
        <p className="text-sm text-muted">No pending leave requests.</p>
      ) : (
        <ResponsiveTable
          table={
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted">
                  <th className="py-2 font-medium">Requester</th>
                  <th className="py-2 font-medium">Type</th>
                  <th className="py-2 font-medium">Dates</th>
                  <th className="py-2 font-medium">Working days</th>
                  <th className="py-2 font-medium">Reason</th>
                  <th className="py-2 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {data.leaveRequests.map((leaveRequest) => (
                  <DecisionRow key={leaveRequest.id} leaveRequest={leaveRequest} />
                ))}
              </tbody>
            </table>
          }
          cards={
            data.leaveRequests.map((leaveRequest) => (
              <DecisionCard key={leaveRequest.id} leaveRequest={leaveRequest} />
            ))
          }
        />
      )}
    </div>
  )
}
