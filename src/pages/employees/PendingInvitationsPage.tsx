import { Button } from '../../components/ui/Button'
import { ResponsiveTable } from '../../components/ui/ResponsiveTable'
import { ApiError, errorMessage } from '../../lib/apiClient'
import { formatDate } from '../../lib/format'
import { useCancelInvitation, useInvitations } from '../../features/employees/hooks'
import { LoadingState } from '../../components/ui/Spinner'

export function PendingInvitationsPage() {
  const { data, isPending, isError, error } = useInvitations()
  const cancelInvitation = useCancelInvitation()

  if (isPending) {
    return <LoadingState />
  }

  if (isError) {
    if (error instanceof ApiError && error.status === 403) {
      return <p className="text-sm text-muted">You don't have access to pending invitations.</p>
    }
    return <p className="text-sm text-error">Could not load pending invitations. Please try again.</p>
  }

  if (data.invitations.length === 0) {
    return <p className="text-sm text-muted">No pending invitations.</p>
  }

  return (
    <div>
      <h1 className="mb-6 text-lg font-semibold text-ink">Pending invitations</h1>
      <ResponsiveTable
        table={
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted">
                <th className="py-2 font-medium">Email</th>
                <th className="py-2 font-medium">Role</th>
                <th className="py-2 font-medium">Expires</th>
                <th className="py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {data.invitations.map((invitation) => (
                <tr key={invitation.id} className="border-b border-border last:border-0 hover:bg-row-hover">
                  <td className="py-2 text-ink-2">{invitation.email}</td>
                  <td className="py-2 text-ink-2">{invitation.role ?? '—'}</td>
                  <td className="py-2 text-ink-2">{formatDate(invitation.expiresAt)}</td>
                  <td className="py-2 text-right">
                    <Button
                      variant="secondary"
                      fullWidth={false}
                      isLoading={cancelInvitation.isPending && cancelInvitation.variables === invitation.id}
                      onClick={() => cancelInvitation.mutate(invitation.id)}
                    >
                      Cancel
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        }
        cards={data.invitations.map((invitation) => (
          <div key={invitation.id} className="rounded-xl border border-border bg-panel p-4">
            <p className="text-sm font-medium text-ink">{invitation.email}</p>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
              <span>Role: {invitation.role ?? '—'}</span>
              <span>Expires: {formatDate(invitation.expiresAt)}</span>
            </div>
            <div className="mt-2">
              <Button
                variant="secondary"
                fullWidth={false}
                isLoading={cancelInvitation.isPending && cancelInvitation.variables === invitation.id}
                onClick={() => cancelInvitation.mutate(invitation.id)}
              >
                Cancel
              </Button>
            </div>
          </div>
        ))}
      />
      {cancelInvitation.isError && (
        <p className="mt-3 text-sm text-error">
          {errorMessage(cancelInvitation.error, 'Could not cancel the invitation.')}
        </p>
      )}
    </div>
  )
}
