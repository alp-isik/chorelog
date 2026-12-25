// Route guards. They wrap a group of routes in App.jsx and send the user
// to the right place when they may not see those pages.

import { useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { hadLogin } from '../browser/phoneMemory'
import { codeInSearch, joinPath, keepCode } from '../invite/joinLink'
import { isAdmin } from './roles'
import { useAuth } from './useAuth'

// Someone who comes by a join link is most often new, and so is everyone on a phone where
// nobody logged in before, or after a trial that the person ended: they start at
// "Make an account". The code stays in the address.
// After a login that ended, the login page says why (notice).
export function RequireLogin() {
  const { user, notice, leftTrial } = useAuth()
  const { search } = useLocation()
  if (!user) {
    const isNew = notice === null && (leftTrial || !hadLogin())
    const page = codeInSearch(search) || isNew ? '/register' : '/login'
    return <Navigate to={keepCode(page, search)} replace />
  }
  return <Outlet />
}

// Login and register: someone who is logged in goes to the home page, or
// to the join page when they came by a join link. It holds the name and the
// email typed on the register page (never the password), so they are still
// there after a step to login and back.
export function RequireGuest() {
  const { user } = useAuth()
  const newAccount = useState({ username: '', email: '' })
  const code = codeInSearch(useLocation().search)
  if (user) {
    return <Navigate to={code ? joinPath(code) : '/'} replace />
  }
  return <Outlet context={newAccount} />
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
