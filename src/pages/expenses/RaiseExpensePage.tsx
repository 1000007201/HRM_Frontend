import { Navigate } from 'react-router-dom'

export function RaiseExpensePage() {
  return <Navigate to="/expenses?new=1" replace />
}
