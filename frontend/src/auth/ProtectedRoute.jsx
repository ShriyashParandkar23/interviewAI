import { Navigate } from 'react-router-dom'
import { useAuth } from './AuthContext.jsx'

export default function ProtectedRoute({ children }) {
  const { token, isLoading } = useAuth()

  if (isLoading) {
    return null
  }

  if (!token) {
    return <Navigate to="/" replace />
  }

  return children
}
