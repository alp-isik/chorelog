// Route guards. They wrap a group of routes in App.jsx and send the user
// to the right place when they may not see those pages.

import { Navigate, Outlet, useLocation } from 'react-router'
import { codeInSearch, joinPath, keepCode } from '../joinLink'
import { isAdmin } from './roles'
import { useAuth } from './useAuth'

// The invite code of a join link stays in the address on the way to login.
export function RequireLogin() {
  const { user } = useAuth()
  const { search } = useLocation()
  if (!user) {
    return <Navigate to={keepCode('/login', search)} replace />
  }
  return <Outlet />
}

// Login and register: someone who is logged in goes to the home page, or
// to the join page when they came by a join link.
export function RequireGuest() {
  const { user } = useAuth()
  const code = codeInSearch(useLocation().search)
  if (user) {
    return <Navigate to={code ? joinPath(code) : '/'} replace />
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
