import { formatDate } from '../../lib/format'

// Re-export the shared formatter under the old name so existing callers
// (EmployeesListPage, SalaryStructurePanel) keep working.
export const formatCalendarDate = formatDate
