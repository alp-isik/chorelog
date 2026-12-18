// The tab bar at the bottom of every page in a household: Chores (admins
// also set up the chores there), Household (the points and the people),
// Stats (the chores in numbers, and the pages of one chore and of all logs)
// and Profile (its account
// settings too). The open tab is filled in.

import { NavLink } from 'react-router'

// A clipboard with a checklist: the chores to tick off.
function ChoresIcon() {
  return (
    <>
      <path d="M8.5 4.5 L5.5 4.5 L5.5 20.5 L18.5 20.5 L18.5 4.5 L15.5 4.5" />
      <path d="M9 3 L15 3 L15 6 L9 6 Z" />
      <path d="M8.5 11.5 L10 13 L12.5 10" />
      <path d="M14.5 11.5 L16 11.5" />
      <path d="M8.5 16.5 L16 16.5" />
    </>
  )
}

// A podium: the Household page is where everyone's points are. Not a house,
// because a house on a tab bar reads as "home", the main page.
function HouseholdIcon() {
  return (
    <>
      <path d="M3 20.5 L21 20.5" />
      <path d="M4 20.5 L4 13.5 L9 13.5" />
      <path d="M9 20.5 L9 8.5 L15 8.5 L15 20.5" />
      <path d="M15 15.5 L20 15.5 L20 20.5" />
      <path d="M12 11.5 L12 16" />
    </>
  )
}

// A line chart that goes up: the chores in numbers. Not bars, which would
// look like the podium of Household.
function StatsIcon() {
  return (
    <>
      <path d="M4 3.5 L4 20.5 L20.5 20.5" />
      <path d="M7.5 16 L11 11.5 L14 14 L19.5 7" />
    </>
  )
}

function ProfileIcon() {
  return (
    <>
      <circle cx="12" cy="8.5" r="3.8" />
      <path d="M4.5 20 C 5.5 15.5, 18.5 15.5, 19.5 20" />
    </>
  )
}

// Icons only, like Instagram, so the tabs fit a small phone. The label is
// for screen readers. The sizes are in px, so a big text setting does not
// push the last tab off the screen.
function Tab({ to, end, label, Icon }) {
  return (
    <NavLink
      to={to}
      end={end}
      className="group flex flex-1 justify-center py-[6px] text-muted focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-marker aria-[current=page]:text-ink"
    >
      <span className="rounded-full px-[16px] py-[6px] group-aria-[current=page]:bg-marker group-aria-[current=page]:text-on-marker">
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="size-[24px] fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
        >
          <Icon />
        </svg>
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
