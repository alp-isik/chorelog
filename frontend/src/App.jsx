import { Navigate, Route, Routes } from 'react-router'
import {
  RequireAdmin,
  RequireGuest,
  RequireHousehold,
  RequireLogin,
  RequireNoHousehold,
} from './auth/guards'
import { useAuth } from './auth/useAuth'
import HouseholdLayout from './components/HouseholdLayout'
import StatusScreen from './components/StatusScreen'
import AccountSettingsPage from './pages/AccountSettingsPage'
import AdminPage from './pages/AdminPage'
import EditChorePage from './pages/EditChorePage'
import HouseholdPage from './pages/HouseholdPage'
import NewChorePage from './pages/NewChorePage'
import ProfilePage from './pages/ProfilePage'
import TasksPage from './pages/TasksPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import StartPage from './pages/StartPage'

export default function App() {
  const { status, retry } = useAuth()

  if (status === 'loading') {
    return <StatusScreen message="Loading…" />
  }
  if (status === 'error') {
    return (
      <StatusScreen message="Can't reach ChoreLog right now.">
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
          <Route element={<HouseholdLayout />}>
            <Route path="/" element={<TasksPage />} />
            <Route path="/household" element={<HouseholdPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/profile/settings" element={<AccountSettingsPage />} />
            <Route element={<RequireAdmin />}>
              <Route path="/admin" element={<AdminPage />} />
              <Route path="/admin/chores/new" element={<NewChorePage />} />
              <Route path="/admin/chores/:id" element={<EditChorePage />} />
            </Route>
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
