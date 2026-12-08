import { Navigate, Route, Routes } from 'react-router'
import { RequireGuest, RequireLogin } from './auth/guards'
import { useAuth } from './auth/useAuth'
import StatusScreen from './components/StatusScreen'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'

export default function App() {
  const { status, retry } = useAuth()

  if (status === 'loading') {
    return <StatusScreen message="Loading..." />
  }
  if (status === 'error') {
    return (
      <StatusScreen message="Can't reach ChoreSync right now.">
        <button type="button" onClick={retry} className="button-primary mt-6">
          Try again
        </button>
      </StatusScreen>
    )
  }

  return (
    <Routes>
      <Route element={<RequireGuest />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route element={<RequireLogin />}>
        <Route path="/" element={<HomePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
