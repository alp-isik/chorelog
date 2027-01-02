import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import {
  KeepTyped,
  RequireAdmin,
  RequireGuest,
  RequireHousehold,
  RequireLogin,
  RequireNoHousehold,
} from './auth/guards'
import { useAuth } from './auth/useAuth'
import HouseholdLayout from './layout/HouseholdLayout'
import StatusScreen from './layout/StatusScreen'
import { useMessages } from './messages/messages'
import ChoresPage from './pages/ChoresPage'
import ChoreStatsPage from './pages/ChoreStatsPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import HistoryPage from './pages/HistoryPage'
import HowOftenPage from './pages/HowOftenPage'
import KeepTrialPage from './pages/KeepTrialPage'
import LoginPage from './pages/LoginPage'
import NewPasswordPage from './pages/NewPasswordPage'
import PeoplePage from './pages/PeoplePage'
import PointsPage from './pages/PointsPage'
import PrivacyPage from './pages/PrivacyPage'
import RegisterPage from './pages/RegisterPage'
import RoomSettingsPage from './pages/RoomSettingsPage'
import RoomsPage from './pages/RoomsPage'
import RoomStatsPage from './pages/RoomStatsPage'
import SettingsPage from './pages/SettingsPage'
import StartPage from './pages/StartPage'
import { useShowsPoints } from './points/pointsShown'

// An address with no page: the way home, with a line that says so.
function NoSuchPage() {
  const { showBriefly } = useMessages()
  useEffect(() => showBriefly('That page is not there. Here are the chores.'), [showBriefly])
  return <Navigate to="/" replace />
}

// The address of the edit list: it opens edit mode on Chores.
function OpenEditMode() {
  return <Navigate to="/" replace state={{ editing: true }} />
}

// History had the address /stats: an old link opens the same page, with its picks.
function OldStatsAddress() {
  const { pathname, search, state } = useLocation()
  const to = { pathname: pathname.replace('/stats', '/history'), search }
  return <Navigate to={to} state={state} replace />
}

// In a household that hides the points, an old link goes to Chores.
function PointsIfShown() {
  return useShowsPoints() ? <PointsPage /> : <Navigate to="/" replace />
}

export default function App() {
  const { status, retry } = useAuth()

  if (status === 'loading') {
    return <StatusScreen message="Loading…" />
  }
  if (status === 'error' || status === 'tooMany') {
    const message =
      status === 'error'
        ? "Can't reach ChoreLog right now."
        : 'Too many requests. Wait a minute and try again.'
    return (
      <StatusScreen message={message}>
        <button type="button" onClick={retry} className="button-primary mt-6">
          Try again
        </button>
      </StatusScreen>
    )
  }

  return (
    <Routes>
      <Route element={<KeepTyped />}>
        <Route element={<RequireGuest />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
        {/* For everyone, with a login or not, like the two under it. */}
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>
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
            <Route path="/points" element={<PointsIfShown />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/history/chores/:id" element={<ChoreStatsPage />} />
            <Route path="/history/how-often" element={<HowOftenPage />} />
            <Route path="/history/rooms" element={<RoomsPage />} />
            <Route path="/history/rooms/:id" element={<RoomStatsPage />} />
            <Route path="/people" element={<PeoplePage />} />
            <Route path="/people/settings" element={<SettingsPage />} />
            <Route path="/keep-trial" element={<KeepTrialPage />} />
            {/* Old addresses. */}
            <Route path="/stats/*" element={<OldStatsAddress />} />
            <Route path="/household" element={<Navigate to="/people" replace />} />
            <Route path="/profile" element={<Navigate to="/people" replace />} />
            <Route path="/profile/settings" element={<Navigate to="/people/settings" replace />} />
            <Route element={<RequireAdmin />}>
              <Route path="/admin" element={<OpenEditMode />} />
              <Route path="/people/settings/rooms" element={<RoomSettingsPage />} />
            </Route>
            <Route path="*" element={<NoSuchPage />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  )
}
