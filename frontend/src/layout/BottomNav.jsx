// The tab bar at the bottom of every page in a household: Chores (admins
// also set up the chores there, and a chore's page opened from it), Points,
// Stats (the logs, how often each chore was done, and a chore's page opened
// from it) and People (the settings too). The open tab is filled in.

import { Link, matchPath, useLocation } from 'react-router'
import { ChoresIcon, PeopleIcon, PointsIcon, StatsIcon } from '../components/icons'

// The sizes are in px, like those of the icons. The word grows with a large text
// setting, up to what fits a quarter of the screen on one line.
// paths: the addresses under this tab.
function Tab({ to, paths, label, Icon }) {
  const { pathname } = useLocation()
  const isOpen = paths.some((path) => matchPath(path, pathname))

  return (
    <Link
      to={to}
      aria-current={isOpen ? 'page' : undefined}
      className="group flex min-w-0 flex-1 flex-col items-center gap-[2px] pt-[6px] pb-[4px] text-muted focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-marker aria-[current=page]:text-ink"
    >
      <span className="tab-icon rounded-full px-[16px] py-[3px] group-aria-[current=page]:bg-marker group-aria-[current=page]:text-on-marker">
        <Icon />
      </span>
      <span className="text-[min(0.8125rem,5.5vw)] leading-[1.35] font-bold">{label}</span>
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
        <Tab to="/points" paths={['/points']} label="Points" Icon={PointsIcon} />
        <Tab to="/stats" paths={['/stats/*']} label="Stats" Icon={StatsIcon} />
        <Tab to="/people" paths={['/people/*']} label="People" Icon={PeopleIcon} />
      </div>
    </nav>
  )
}
