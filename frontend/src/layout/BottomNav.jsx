// The tab bar at the bottom of every page in a household: Chores (admins
// also set up the chores there, and a chore's page opened from it), Points,
// History (the logs, how often each chore was done, and a chore's page opened
// from it) and People (the settings too). The open tab is filled in, and
// the fill slides to the next one. A household that hides the points has no tab for them.
//
// The bar floats: the page shows around it, and fades out under it, also the row of places (z-10). On
// a wide window it is the menu at the side: the same links as rows, under the logo and the name
// (side-menu.css).

import { Link, matchPath, useLocation } from 'react-router'
import { useIsWide } from '../browser/useIsWide'
import { ChoresIcon, PeopleIcon, PointsIcon, StatsIcon } from '../components/icons'
import { useShowsPoints } from '../points/pointsShown'
import './side-menu.css'

// paths: the addresses under this tab.
const TABS = [
  { to: '/', paths: ['/', '/chores/:id'], label: 'Chores', Icon: ChoresIcon },
  { to: '/points', paths: ['/points'], label: 'Points', Icon: PointsIcon },
  { to: '/history', paths: ['/history/*'], label: 'History', Icon: StatsIcon },
  { to: '/people', paths: ['/people/*'], label: 'People', Icon: PeopleIcon },
]

// The sizes are in px, like those of the icons. The word grows with a large text
// setting, up to what fits a quarter of the screen on one line.
function Tab({ to, label, Icon, isOpen }) {
  return (
    <Link
      to={to}
      aria-current={isOpen ? 'page' : undefined}
      className="tab relative flex min-w-0 flex-1 flex-col items-center gap-px rounded-[22px] pt-[3px] pb-[4px] text-muted focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-marker aria-[current=page]:text-on-marker"
    >
      <span className="tab-icon rounded-full px-[8px]">
        <Icon />
      </span>
      <span className="tab-word text-[min(0.8125rem,5.2vw)] leading-[1.2] font-bold">{label}</span>
    </Link>
  )
}

export default function BottomNav() {
  const { pathname } = useLocation()
  const isWide = useIsWide()
  const showPoints = useShowsPoints()
  const tabs = showPoints ? TABS : TABS.filter(({ to }) => to !== '/points')
  const open = tabs.findIndex(({ paths }) => paths.some((path) => matchPath(path, pathname)))

  return (
    <nav
      aria-label="Main"
      className="tab-bar pointer-events-none fixed inset-x-0 bottom-(--screen-bottom) z-20 px-[12px] pt-[12px] pb-(--under-tabs)"
    >
      <div className="tab-list pointer-events-auto relative mx-auto flex w-full max-w-[calc(var(--container-md)-24px)] rounded-[26px] border-2 border-ink bg-paper p-[2px]">
        {/* On a page under no tab it is not there, so it comes back in its place, with no slide. */}
        {open !== -1 && (
          <span
            aria-hidden="true"
            className="tab-fill"
            style={{
              '--tabs': tabs.length,
              transform: `translate${isWide ? 'Y' : 'X'}(${open * 100}%)`,
            }}
          />
        )}
        {tabs.map(({ to, label, Icon }, index) => (
          <Tab key={to} to={to} label={label} Icon={Icon} isOpen={index === open} />
        ))}
      </div>
    </nav>
  )
}
