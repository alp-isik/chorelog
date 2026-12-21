import { Navigate, Route, Routes, useLocation, useParams } from 'react-router'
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
import ChoreStatsPage from './pages/ChoreStatsPage'
import HouseholdPage from './pages/HouseholdPage'
import HowOftenPage from './pages/HowOftenPage'
import ProfilePage from './pages/ProfilePage'
import StatsPage from './pages/StatsPage'
import TasksPage from './pages/TasksPage'
import LoginPage from './pages/LoginPage'
import PointsPage from './pages/PointsPage'
import RegisterPage from './pages/RegisterPage'
import StartPage from './pages/StartPage'

// The old addresses of the Manage pages open edit mode on Chores, with the
// sheet to add or edit a chore, so old links still work. sheet: 'new',
// 'edit' (the chore id is in the address) or none.
function OpenEditMode({ sheet }) {
  const { id } = useParams()
  const state = { editing: true, sheet: null }
  if (sheet === 'new') {
    state.sheet = { mode: 'new', categoryId: '' }
  }
  if (sheet === 'edit') {
    state.sheet = { mode: 'edit', taskId: Number(id) }
  }
  return <Navigate to="/" replace state={state} />
}

// The old address of the logs, which are on Stats now. The picked person
// (?person=2) stays.
function OpenStats() {
  const { search } = useLocation()
  return <Navigate to={{ pathname: '/stats', search }} replace />
}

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
            <Route path="/chores/:id" element={<ChoreStatsPage />} />
            <Route path="/household" element={<HouseholdPage />} />
            <Route path="/points" element={<PointsPage />} />
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/stats/chores/:id" element={<ChoreStatsPage />} />
            <Route path="/stats/how-often" element={<HowOftenPage />} />
            <Route path="/stats/logs" element={<OpenStats />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/profile/settings" element={<AccountSettingsPage />} />
            <Route element={<RequireAdmin />}>
              <Route path="/admin" element={<OpenEditMode />} />
              <Route path="/admin/chores/new" element={<OpenEditMode sheet="new" />} />
              <Route path="/admin/chores/:id" element={<OpenEditMode sheet="edit" />} />
            </Route>
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
