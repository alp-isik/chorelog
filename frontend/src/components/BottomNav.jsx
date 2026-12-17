// The tab bar at the bottom of every page in a household: Chores,
// Household (the points and the people), Manage for admins, and Profile
// (its account settings too). The open tab is filled in.

import { NavLink } from 'react-router'
import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'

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

// Sliders: setting up the chores.
function ManageIcon() {
  return (
    <>
      <path d="M4 6.5 L7 6.5 M11 6.5 L20 6.5" />
      <circle cx="9" cy="6.5" r="2" />
      <path d="M4 12 L13 12 M17 12 L20 12" />
      <circle cx="15" cy="12" r="2" />
      <path d="M4 17.5 L6 17.5 M10 17.5 L20 17.5" />
      <circle cx="8" cy="17.5" r="2" />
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
  const { user } = useAuth()

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 border-t-2 border-ink bg-paper pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto flex w-full max-w-md px-2">
        <Tab to="/" end label="Chores" Icon={ChoresIcon} />
        <Tab to="/household" label="Household" Icon={HouseholdIcon} />
        {isAdmin(user) && <Tab to="/admin" label="Manage" Icon={ManageIcon} />}
        <Tab to="/profile" label="Profile" Icon={ProfileIcon} />
      </div>
    </nav>
  )
}
