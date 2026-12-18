// The tab bar at the bottom of every page in a household: Chores (admins
// also set up the chores there), Household (the points and the people),
// Stats (the logs, how often each chore was done, and the pages of one chore)
// and Profile (its account settings too). The open tab is filled in.

import { NavLink } from 'react-router'
import { ChoresIcon, HouseholdIcon, ProfileIcon, StatsIcon } from './icons'

// Icons only, like Instagram, so the tabs fit a small phone. The label is
// for screen readers. The sizes are in px, like those of the icons.
function Tab({ to, end, label, Icon }) {
  return (
    <NavLink
      to={to}
      end={end}
      className="group flex flex-1 justify-center py-[6px] text-muted focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-marker aria-[current=page]:text-ink"
    >
      <span className="rounded-full px-[16px] py-[6px] group-aria-[current=page]:bg-marker group-aria-[current=page]:text-on-marker">
        <Icon />
      </span>
      <span className="sr-only">{label}</span>
    </NavLink>
  )
}

export default function BottomNav() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 border-t-2 border-ink bg-paper pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto flex w-full max-w-md px-2">
        <Tab to="/" end label="Chores" Icon={ChoresIcon} />
        <Tab to="/household" label="Household" Icon={HouseholdIcon} />
        <Tab to="/stats" label="Stats" Icon={StatsIcon} />
        <Tab to="/profile" label="Profile" Icon={ProfileIcon} />
      </div>
    </nav>
  )
}
