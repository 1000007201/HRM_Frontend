import { apiFetch } from '../../lib/apiClient'
import { API_BASE_URL } from '../../lib/auth-client'
import type {
  CreateDepartmentInput,
  CreateEmployeeInput,
  Department,
  Employee,
  EmployeeDocument,
  EmployeeDocumentType,
  EmployeeListResult,
  Invitation,
  InvitationLink,
  OrgChartNode,
  UpdateDepartmentInput,
  UpdateEmployeeInput,
} from './types'

export function listEmployees(page: number, pageSize: number) {
  return apiFetch<EmployeeListResult>(`/employees?page=${page}&pageSize=${pageSize}`)
}

// Backend caps pageSize at 100 (employees.routes.ts) — fetch every page and
// flatten, for callers (dashboard stats) that need the whole org at once.
const MAX_PAGE_SIZE = 100

export async function listAllEmployees(): Promise<Employee[]> {
  const firstPage = await listEmployees(1, MAX_PAGE_SIZE)
  const totalPages = Math.ceil(firstPage.total / firstPage.pageSize)
  const restPages = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) => listEmployees(index + 2, MAX_PAGE_SIZE)),
  )
  return [firstPage, ...restPages].flatMap((result) => result.employees)
}

export function getEmployee(id: string) {
  return apiFetch<{ employee: Employee }>(`/employees/${id}`)
}

export function getMyEmployee() {
  return apiFetch<{ employee: Employee }>('/employees/me')
}

export function createEmployee(input: CreateEmployeeInput) {
  return apiFetch<{ employee: Employee }>('/employees', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updateEmployee(id: string, input: UpdateEmployeeInput) {
  return apiFetch<{ employee: Employee }>(`/employees/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function inviteEmployee(id: string) {
  return apiFetch<{ invitation: Invitation }>(`/employees/${id}/invite`, { method: 'POST' })
}

export function getInvitationLink(id: string) {
  return apiFetch<InvitationLink>(`/employees/${id}/invite-link`)
}

export function listInvitations() {
  return apiFetch<{ invitations: Invitation[] }>('/invitations')
}

export function cancelInvitation(id: string) {
  return apiFetch<{ invitation: Invitation }>(`/invitations/${id}/cancel`, { method: 'POST' })
}

export function getOrgChart() {
  return apiFetch<{ tree: OrgChartNode[] }>('/employees/org-chart')
}

export function listEmployeeDocuments(employeeId: string) {
  return apiFetch<{ documents: EmployeeDocument[] }>(`/employees/${employeeId}/documents`)
}

export function uploadEmployeeDocument(employeeId: string, type: EmployeeDocumentType, file: File) {
  const formData = new FormData()
  // `type` must come before `file` — the backend reads it off the fields
  // collected while streaming up to the file part.
  formData.append('type', type)
  formData.append('file', file)
  return apiFetch<{ document: EmployeeDocument }>(`/employees/${employeeId}/documents`, {
    method: 'POST',
    body: formData,
  })
}

export function deleteEmployeeDocument(employeeId: string, documentId: string) {
  return apiFetch<{ deleted: boolean }>(`/employees/${employeeId}/documents/${documentId}`, {
    method: 'DELETE',
  })
}

// Session cookie rides along on a plain top-level navigation, so downloads
// are a normal <a href> rather than a fetch-and-blob dance.
export function employeeDocumentDownloadUrl(employeeId: string, documentId: string) {
  return `${API_BASE_URL}/employees/${employeeId}/documents/${documentId}/download`
}

export function listDepartments() {
  return apiFetch<{ departments: Department[] }>('/departments')
}

export function createDepartment(input: CreateDepartmentInput) {
  return apiFetch<{ department: Department }>('/departments', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updateDepartment(id: string, input: UpdateDepartmentInput) {
  return apiFetch<{ department: Department }>(`/departments/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function deleteDepartment(id: string) {
  return apiFetch<{ deleted: boolean }>(`/departments/${id}`, { method: 'DELETE' })
}
