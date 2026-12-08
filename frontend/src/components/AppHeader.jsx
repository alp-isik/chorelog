// The top bar of the pages after login: the name (a link home), the
// light/dark toggle, "Manage" for admins, and "Log out".

import { Link } from 'react-router'
import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import ThemeToggle from './ThemeToggle'

export default function AppHeader() {
  const { user, logout } = useAuth()
  const showManage = user.groupId && isAdmin(user)

  return (
    <header className="flex items-center justify-between gap-2">
      <Link
        to="/"
        className="rounded-lg font-marker text-2xl font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker"
      >
        ChoreSync
      </Link>
      <nav className="flex items-center gap-3 whitespace-nowrap">
        <ThemeToggle />
        {showManage && (
          <Link to="/admin" className="text-link">
            Manage
          </Link>
        )}
        <button type="button" onClick={logout} className="text-link">
          Log out
        </button>
      </nav>
    </header>
  )
}
