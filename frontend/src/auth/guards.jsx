// Route guards. They wrap a group of routes in App.jsx and send the user
// to the right place when they may not see those pages.

import { Navigate, Outlet, useLocation } from 'react-router'
import { isAdmin } from './roles'
import { useAuth } from './useAuth'

export function RequireLogin() {
  const { user } = useAuth()
  if (!user) {
    return <Navigate to="/login" replace />
  }
  return <Outlet />
}

// Login and register: someone who is logged in goes to the home page.
export function RequireGuest() {
  const { user } = useAuth()
  if (user) {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}

// Pages inside a household. Use inside RequireLogin.
export function RequireHousehold() {
  const { user } = useAuth()
  if (!user.groupId) {
    return <Navigate to="/start" replace />
  }
  return <Outlet />
}

// The page to create or join a household. Use inside RequireLogin. The
// owner who just started a household stays to share its code (StartPage).
export function RequireNoHousehold() {
  const { user } = useAuth()
  const { state } = useLocation()
  if (user.groupId && !state?.newHousehold) {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}

// The admin pages: owners and admins only. Use inside RequireHousehold.
// A demoted admin gets a 403 from the API, the user is loaded again, and
// this guard sends them home.
export function RequireAdmin() {
  const { user } = useAuth()
  if (!isAdmin(user)) {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}
