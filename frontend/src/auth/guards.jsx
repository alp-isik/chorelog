// Route guards. They wrap a group of routes in App.jsx and send the user
// to the right place when they may not see those pages.

import { useState } from 'react'
import { Navigate, Outlet, useLocation, useOutletContext } from 'react-router'
import { hadLogin } from '../browser/phoneMemory'
import { codeInSearch, joinPath, keepCode } from '../invite/joinLink'
import InvitePage from '../pages/InvitePage'
import { formInSearch } from '../trial/householdPick'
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

// Around the pages to log in, to make an account and for a forgotten password. It holds the name and
// the email typed on one of them, never a password, so they are there on the others too.
export function KeepTyped() {
  const typed = useState({ username: '', email: '' })
  return <Outlet context={typed} />
}

// Login and register: someone who is logged in goes to the home page, or
// to the join page when they came by a join link. Someone in a trial with a join link stays: the
// trial ends when they have an account (InvitePage). Use inside KeepTyped.
export function RequireGuest() {
  const { user } = useAuth()
  const typed = useOutletContext()
  const code = codeInSearch(useLocation().search)
  const joinsFromTrial = code !== '' && Boolean(user?.household?.trialEndsAt)
  if (user && !joinsFromTrial) {
    return <Navigate to={code ? joinPath(code) : '/'} replace />
  }
  return <Outlet context={typed} />
}

// Pages inside a household. Use inside RequireLogin.
export function RequireHousehold() {
  const { user } = useAuth()
  const { search } = useLocation()
  if (!user.householdId) {
    // Someone who left for an invite goes on to join (InvitePage). Someone who made an account in a
    // trial goes on with the household they picked there (KeepTrialPage).
    return (
      <Navigate to={keepCode('/start', search)} state={{ form: formInSearch(search) }} replace />
    )
  }
  return <Outlet />
}

// The page to create or join a household. Use inside RequireLogin. The
// owner who just started a household stays to share its code (StartPage).
// Someone in a household who opens a join link reads what is in the way.
export function RequireNoHousehold() {
  const { user, justJoined } = useAuth()
  const { search, state } = useLocation()
  if (!user.householdId || state?.newHousehold) {
    return <Outlet />
  }
  if (codeInSearch(search) && !justJoined) {
    return <InvitePage />
  }
  return <Navigate to="/" replace />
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
