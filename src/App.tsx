import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth } from './components/auth/RequireAuth'
import { RequireGuest } from './components/auth/RequireGuest'
import { AppLayout } from './components/layout/AppLayout'
import { Spinner } from './components/ui/Spinner'

const SignInPage = lazy(() => import('./pages/auth/SignInPage').then((m) => ({ default: m.SignInPage })))
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })))
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })))
const RegisterCompanyPage = lazy(() => import('./pages/auth/RegisterCompanyPage').then((m) => ({ default: m.RegisterCompanyPage })))
const AcceptInvitationPage = lazy(() => import('./pages/auth/AcceptInvitationPage').then((m) => ({ default: m.AcceptInvitationPage })))
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const EmployeesListPage = lazy(() => import('./pages/employees/EmployeesListPage').then((m) => ({ default: m.EmployeesListPage })))
const EmployeeDetailPage = lazy(() => import('./pages/employees/EmployeeDetailPage').then((m) => ({ default: m.EmployeeDetailPage })))
const CreateEmployeePage = lazy(() => import('./pages/employees/CreateEmployeePage').then((m) => ({ default: m.CreateEmployeePage })))
const EditEmployeePage = lazy(() => import('./pages/employees/EditEmployeePage').then((m) => ({ default: m.EditEmployeePage })))
const PendingInvitationsPage = lazy(() => import('./pages/employees/PendingInvitationsPage').then((m) => ({ default: m.PendingInvitationsPage })))
const OrgChartPage = lazy(() => import('./pages/employees/OrgChartPage').then((m) => ({ default: m.OrgChartPage })))
const DepartmentsPage = lazy(() => import('./pages/employees/DepartmentsPage').then((m) => ({ default: m.DepartmentsPage })))
const MyLeavePage = lazy(() => import('./pages/leave/MyLeavePage').then((m) => ({ default: m.MyLeavePage })))
const LeaveApprovalsPage = lazy(() => import('./pages/leave/LeaveApprovalsPage').then((m) => ({ default: m.LeaveApprovalsPage })))
const LeaveTypesPage = lazy(() => import('./pages/leave/LeaveTypesPage').then((m) => ({ default: m.LeaveTypesPage })))
const HolidaysPage = lazy(() => import('./pages/holidays/HolidaysPage').then((m) => ({ default: m.HolidaysPage })))
const SalaryComponentsPage = lazy(() => import('./pages/salary/SalaryComponentsPage').then((m) => ({ default: m.SalaryComponentsPage })))
const PayrollSettingsPage = lazy(() => import('./pages/payroll/PayrollSettingsPage').then((m) => ({ default: m.PayrollSettingsPage })))
const PayrollRunsPage = lazy(() => import('./pages/payroll/PayrollRunsPage').then((m) => ({ default: m.PayrollRunsPage })))
const PayrollRunDetailPage = lazy(() => import('./pages/payroll/PayrollRunDetailPage').then((m) => ({ default: m.PayrollRunDetailPage })))
const MyPayrollPage = lazy(() => import('./pages/payroll/MyPayrollPage').then((m) => ({ default: m.MyPayrollPage })))
const MyAttendancePage = lazy(() => import('./pages/attendance/MyAttendancePage').then((m) => ({ default: m.MyAttendancePage })))
const HrDayViewPage = lazy(() => import('./pages/attendance/HrDayViewPage').then((m) => ({ default: m.HrDayViewPage })))
const AttendanceApprovalsPage = lazy(() => import('./pages/attendance/AttendanceApprovalsPage').then((m) => ({ default: m.AttendanceApprovalsPage })))
const AttendanceSettingsPage = lazy(() => import('./pages/attendance/AttendanceSettingsPage').then((m) => ({ default: m.AttendanceSettingsPage })))
const MyExpensesPage = lazy(() => import('./pages/expenses/MyExpensesPage').then((m) => ({ default: m.MyExpensesPage })))
const ExpenseDetailPage = lazy(() => import('./pages/expenses/ExpenseDetailPage').then((m) => ({ default: m.ExpenseDetailPage })))
const ExpenseApprovalsPage = lazy(() => import('./pages/expenses/ExpenseApprovalsPage').then((m) => ({ default: m.ExpenseApprovalsPage })))
const AdminExpensesPage = lazy(() => import('./pages/expenses/AdminExpensesPage').then((m) => ({ default: m.AdminExpensesPage })))
const ExpenseTypesPage = lazy(() => import('./pages/expenses/ExpenseTypesPage').then((m) => ({ default: m.ExpenseTypesPage })))

function PageFallback() {
  return (
    <div className="flex items-center justify-center py-20">
      <Spinner />
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route element={<RequireGuest />}>
            <Route path="/login" element={<SignInPage />} />
          </Route>
          <Route path="/register-company" element={<RegisterCompanyPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/accept-invitation/:invitationId" element={<AcceptInvitationPage />} />

          <Route element={<RequireAuth />}>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/employees" element={<EmployeesListPage />} />
              <Route path="/org-chart" element={<OrgChartPage />} />
              <Route path="/employees/new" element={<CreateEmployeePage />} />
              <Route path="/employees/:id" element={<EmployeeDetailPage />} />
              <Route path="/employees/:id/edit" element={<EditEmployeePage />} />
              <Route path="/invitations" element={<PendingInvitationsPage />} />
              <Route path="/departments" element={<DepartmentsPage />} />
              <Route path="/leave" element={<MyLeavePage />} />
              <Route path="/leave/apply" element={<Navigate to="/leave" replace />} />
              <Route path="/leave/approvals" element={<LeaveApprovalsPage />} />
              <Route path="/leave/types" element={<LeaveTypesPage />} />
              <Route path="/holidays" element={<HolidaysPage />} />
              <Route path="/attendance" element={<MyAttendancePage />} />
              <Route path="/attendance/day" element={<HrDayViewPage />} />
              <Route path="/attendance/approvals" element={<AttendanceApprovalsPage />} />
              <Route path="/attendance/settings" element={<AttendanceSettingsPage />} />
              <Route path="/expenses" element={<MyExpensesPage />} />
              <Route path="/expenses/new" element={<Navigate to="/expenses?new=1" replace />} />
              <Route path="/expenses/manager-approvals" element={<ExpenseApprovalsPage />} />
              <Route path="/expenses/admin" element={<AdminExpensesPage />} />
              <Route path="/expenses/types" element={<ExpenseTypesPage />} />
              <Route path="/expenses/:id" element={<ExpenseDetailPage />} />
              <Route path="/salary-components" element={<SalaryComponentsPage />} />
              <Route path="/payroll-settings" element={<PayrollSettingsPage />} />
              <Route path="/payroll" element={<PayrollRunsPage />} />
              <Route path="/payroll/:runId" element={<PayrollRunDetailPage />} />
              <Route path="/my-payroll" element={<MyPayrollPage />} />
            </Route>
          </Route>

          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

export default App
