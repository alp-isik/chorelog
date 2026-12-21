// The tab bar at the bottom of every page in a household: Chores (admins
// also set up the chores there, and a chore's page opened from it), Household
// (the points and the people), Stats (the logs, how often each chore was done,
// and a chore's page opened from it) and Profile (its account settings too).
// The open tab is filled in.

import { Link, matchPath, useLocation } from 'react-router'
import { ChoresIcon, HouseholdIcon, ProfileIcon, StatsIcon } from './icons'

// Icons only, like Instagram, so the tabs fit a small phone. The label is
// for screen readers. The sizes are in px, like those of the icons.
// paths: the addresses under this tab.
function Tab({ to, paths, label, Icon }) {
  const { pathname } = useLocation()
  const isOpen = paths.some((path) => matchPath(path, pathname))

  return (
    <Link
      to={to}
      aria-current={isOpen ? 'page' : undefined}
      className="group flex flex-1 justify-center py-[6px] text-muted focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-marker aria-[current=page]:text-ink"
    >
      <span className="rounded-full px-[16px] py-[6px] group-aria-[current=page]:bg-marker group-aria-[current=page]:text-on-marker">
        <Icon />
      </span>
      <span className="sr-only">{label}</span>
    </Link>
  )
}

export default function BottomNav() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 border-t-2 border-ink bg-paper pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto flex w-full max-w-md px-2">
        <Tab to="/" paths={['/', '/chores/:id']} label="Chores" Icon={ChoresIcon} />
        <Tab to="/household" paths={['/household']} label="Household" Icon={HouseholdIcon} />
        <Tab to="/stats" paths={['/stats/*']} label="Stats" Icon={StatsIcon} />
        <Tab to="/profile" paths={['/profile/*']} label="Profile" Icon={ProfileIcon} />
      </div>
    </nav>
  )
}
