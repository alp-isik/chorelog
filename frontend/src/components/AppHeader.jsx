// The top bar of the pages after login: the logo and the name (a link home)
// and the light/dark toggle. In a household, "Log out" is in the account
// settings; the start page asks for it here with withLogout.

import { Link } from 'react-router'
import PageArt from '../art/PageArt'
import { useAuth } from '../auth/useAuth'
import ThemeToggle from './ThemeToggle'

export default function AppHeader({ withLogout = false, children }) {
  const { logout } = useAuth()

  return (
    <header className="flex flex-wrap items-center justify-between gap-2">
      <Link
        to="/"
        className="flex items-center gap-2 rounded-lg font-marker text-2xl font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker"
      >
        {/* The logo is as tall as the name's line, 32 px. */}
        <PageArt name="logo/header" />
        ChoreLog
      </Link>
      {children}
      <div className="flex items-center gap-3 whitespace-nowrap">
        <ThemeToggle />
        {withLogout && (
          <button type="button" onClick={logout} className="button-outline">
            Log out
          </button>
        )}
      </div>
    </header>
  )
}
