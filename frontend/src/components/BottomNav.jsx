// The tab bar at the bottom of every page in a household: Chores, Points,
// Manage for admins, Household and Profile. The open tab is filled in.

import { NavLink } from 'react-router'
import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'

function ChoresIcon() {
  return (
    <>
      <path d="M5 5.5 L18.5 5 L19 18.5 L5.5 19 Z" />
      <path d="M8.5 12 L11 14.5 L16 8.5" />
    </>
  )
}

function PointsIcon() {
  return (
    <path d="M12 3.5 L14.4 9 L20.3 9.4 L15.8 13.2 L17.2 19 L12 15.9 L6.8 19 L8.2 13.2 L3.7 9.4 L9.6 9 Z" />
  )
}

function ManageIcon() {
  return (
    <>
      <path d="M15.5 4.5 L19.5 8.5 L9 19 L4.5 19.5 L5 15 Z" />
      <path d="M13 7 L17 11" />
    </>
  )
}

function HouseholdIcon() {
  return (
    <>
      <path d="M4 11 L12 4.5 L20 11" />
      <path d="M6 9.5 L6.5 19.5 L17.5 19 L18 9.5" />
      <path d="M10 19.3 L10 14.5 L14 14.5 L14 19.1" />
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

// Icons only, like Instagram, so 5 tabs fit a small phone. The label is
// for screen readers.
function Tab({ to, end, label, Icon }) {
  return (
    <NavLink
      to={to}
      end={end}
      className="group flex flex-1 justify-center py-2.5 text-muted focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-marker aria-[current=page]:text-ink"
    >
      <span className="rounded-full px-4 py-1.5 group-aria-[current=page]:bg-marker group-aria-[current=page]:text-on-marker">
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="size-6 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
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
        <Tab to="/points" label="Points" Icon={PointsIcon} />
        {isAdmin(user) && <Tab to="/admin" label="Manage" Icon={ManageIcon} />}
        <Tab to="/household" label="Household" Icon={HouseholdIcon} />
        <Tab to="/profile" label="Profile" Icon={ProfileIcon} />
      </div>
    </nav>
  )
}
