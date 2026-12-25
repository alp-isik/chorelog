// The top bar of the pages after login: the logo and the name (a link home),
// the picture of the page, if it has one, and the light/dark toggle. It has the
// same height on every page, so nothing in it moves from page to page. In a
// household, "Log out" is in the settings; the start page asks for it here with
// withLogout.

import { Link } from 'react-router'
import { useSave } from '../api/useSave'
import PageArt from '../art/PageArt'
import { useAuth } from '../auth/useAuth'
import { LogOutIcon } from '../components/icons'
import ErrorMessage from '../messages/ErrorMessage'
import ThemeToggle from './ThemeToggle'

export default function AppHeader({ withLogout = false, art = null }) {
  const { logout } = useAuth()
  const { error, save } = useSave()

  return (
    // z-20: in edit mode on Chores, the picture ends over the row under it.
    <header className="@container relative z-20">
      <div className="flex min-h-[80px] flex-wrap items-center justify-between gap-2">
        {/* The name is in px, like the logo: with large text it would push the
          picture and the toggle onto another line. */}
        <Link
          to="/"
          className="flex items-center gap-2 rounded-lg font-marker text-[24px] font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker"
        >
          <PageArt name="logo/header" />
          ChoreLog
        </Link>
        {/* A picture is 88 px high (scripts/cut-art.js): it reaches 4 px over the
          bar and 4 px under it. On a small phone it is smaller, and with large text
          there it has no room. */}
        {art && (
          <div className="grid h-[80px] min-w-0 @max-[260px]:hidden flex-1 grid-cols-[minmax(0,1fr)] place-items-center">
            {art}
          </div>
        )}
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {withLogout && (
            <button
              type="button"
              onClick={() => save(logout, 'Could not log out.')}
              aria-label="Log out"
              title="Log out"
              className="button-icon size-[44px] [&_svg]:size-[24px]"
            >
              <LogOutIcon />
            </button>
          )}
        </div>
      </div>
      {withLogout && <ErrorMessage text={error?.text} />}
    </header>
  )
}
