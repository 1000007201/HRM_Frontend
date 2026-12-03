import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from './api'
import type { LeaveStatus, UpdateLeaveTypeInput } from './types'

const leaveTypesKey = ['leave', 'types'] as const
const allLeaveTypesKey = ['leave', 'types', 'all'] as const
const myBalancesKey = ['leave', 'balances', 'me'] as const
const myRequestsKey = (status?: LeaveStatus) => ['leave', 'requests', 'me', status ?? 'all'] as const
const pendingRequestsKey = ['leave', 'requests', 'pending'] as const

export function useLeaveTypes() {
  return useQuery({
    queryKey: leaveTypesKey,
    queryFn: () => api.listLeaveTypes(),
  })
}

export function useAllLeaveTypes() {
  return useQuery({
    queryKey: allLeaveTypesKey,
    queryFn: () => api.listLeaveTypes(true),
  })
}

export function useCreateLeaveType() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: api.createLeaveType,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leave', 'types'] })
    },
  })
}

export function useUpdateLeaveType() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateLeaveTypeInput }) => api.updateLeaveType(id, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leave', 'types'] })
    },
  })
}

export function useToggleLeaveTypeActive() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.toggleLeaveTypeActive(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leave', 'types'] })
    },
  })
}

// Also invalidates balances — an updated quota re-syncs everyone's current-
// year floater balance server-side (see updateFloaterQuota in the backend),
// so this admin's own balance panel needs a refetch too, not just the list.
export function useUpdateFloaterQuota() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (annualGrantDays: number) => api.updateFloaterQuota(annualGrantDays),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: leaveTypesKey })
      queryClient.invalidateQueries({ queryKey: myBalancesKey })
    },
  })
}

export function useMyLeaveBalances() {
  return useQuery({
    queryKey: myBalancesKey,
    queryFn: () => api.getMyLeaveBalances(),
  })
}

export function useEmployeeLeaveBalances(employeeId: string) {
  return useQuery({
    queryKey: ['leave', 'balances', employeeId],
    queryFn: () => api.getEmployeeLeaveBalances(employeeId),
  })
}

export function useMyLeaveRequests(status?: LeaveStatus) {
  return useQuery({
    queryKey: myRequestsKey(status),
    queryFn: () => api.listMyLeaveRequests(status),
  })
}

export function usePendingLeaveRequests() {
  return useQuery({
    queryKey: pendingRequestsKey,
    queryFn: () => api.listPendingLeaveRequests(),
  })
}

// Every mutation below invalidates the whole `leave` query root — approve/
// reject/cancel/create each touch some combination of the requests list and
// the balances panel, and re-fetching both is one cheap extra GET, not worth
// tracking the exact combination per action.
export function useCreateLeaveRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: api.createLeaveRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leave'] })
    },
  })
}

export function useCancelLeaveRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.cancelLeaveRequest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leave'] })
    },
  })
}

export function useApproveLeaveRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, decisionNote }: { id: string; decisionNote?: string }) => api.approveLeaveRequest(id, decisionNote),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leave'] })
    },
  })
}

export function useRejectLeaveRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, decisionNote }: { id: string; decisionNote?: string }) => api.rejectLeaveRequest(id, decisionNote),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leave'] })
    },
  })
}
