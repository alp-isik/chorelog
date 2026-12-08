import { Navigate, Route, Routes } from 'react-router'
import { RequireGuest, RequireHousehold, RequireLogin, RequireNoHousehold } from './auth/guards'
import { useAuth } from './auth/useAuth'
import StatusScreen from './components/StatusScreen'
import TasksPage from './pages/TasksPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import StartPage from './pages/StartPage'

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
        <Route element={<RequireNoHousehold />}>
          <Route path="/start" element={<StartPage />} />
        </Route>
        <Route element={<RequireHousehold />}>
          <Route path="/" element={<TasksPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
