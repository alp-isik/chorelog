import { Navigate, Route, Routes } from 'react-router'
import {
  RequireAdmin,
  RequireGuest,
  RequireHousehold,
  RequireLogin,
  RequireNoHousehold,
} from './auth/guards'
import { useAuth } from './auth/useAuth'
import HouseholdLayout from './layout/HouseholdLayout'
import StatusScreen from './layout/StatusScreen'
import ChoresPage from './pages/ChoresPage'
import ChoreStatsPage from './pages/ChoreStatsPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import HowOftenPage from './pages/HowOftenPage'
import LoginPage from './pages/LoginPage'
import NewPasswordPage from './pages/NewPasswordPage'
import PeoplePage from './pages/PeoplePage'
import PointsPage from './pages/PointsPage'
import PrivacyPage from './pages/PrivacyPage'
import RegisterPage from './pages/RegisterPage'
import SettingsPage from './pages/SettingsPage'
import StartPage from './pages/StartPage'
import StatsPage from './pages/StatsPage'

// The address of the edit list: it opens edit mode on Chores.
function OpenEditMode() {
  return <Navigate to="/" replace state={{ editing: true }} />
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
      {/* For everyone, with a login or not. */}
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/new-password" element={<NewPasswordPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route element={<RequireLogin />}>
        <Route element={<RequireNoHousehold />}>
          <Route path="/start" element={<StartPage />} />
        </Route>
        <Route element={<RequireHousehold />}>
          <Route element={<HouseholdLayout />}>
            <Route path="/" element={<ChoresPage />} />
            <Route path="/chores/:id" element={<ChoreStatsPage />} />
            <Route path="/points" element={<PointsPage />} />
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/stats/chores/:id" element={<ChoreStatsPage />} />
            <Route path="/stats/how-often" element={<HowOftenPage />} />
            <Route path="/people" element={<PeoplePage />} />
            <Route path="/people/settings" element={<SettingsPage />} />
            {/* Old addresses. */}
            <Route path="/household" element={<Navigate to="/people" replace />} />
            <Route path="/profile" element={<Navigate to="/people" replace />} />
            <Route path="/profile/settings" element={<Navigate to="/people/settings" replace />} />
            <Route element={<RequireAdmin />}>
              <Route path="/admin" element={<OpenEditMode />} />
            </Route>
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
