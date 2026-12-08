// Route guards. They wrap a group of routes in App.jsx and send the user
// to the right place when they may not see those pages.

import { Navigate, Outlet } from 'react-router'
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
