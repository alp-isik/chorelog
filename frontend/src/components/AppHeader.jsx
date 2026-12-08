// The top bar of the pages after login: the name (a link home), the
// light/dark toggle and "Log out". The pages in a household are reached
// from the tab bar at the bottom.

import { Link } from 'react-router'
import { useAuth } from '../auth/useAuth'
import ThemeToggle from './ThemeToggle'

export default function AppHeader() {
  const { logout } = useAuth()

  return (
    <header className="flex items-center justify-between gap-2">
      <Link
        to="/"
        className="rounded-lg font-marker text-2xl font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker"
      >
        ChoreSync
      </Link>
      <div className="flex items-center gap-3 whitespace-nowrap">
        <ThemeToggle />
        <button type="button" onClick={logout} className="button-outline">
          Log out
        </button>
      </div>
    </header>
  )
}
