// Admin, in edit mode on Chores: the buttons that add to the list. Each one is as large as what it
// makes: a chore small under its room, a room like the heading of a room, a floor like the one of a
// floor.

import { PlusIcon } from '../components/icons'

// headingName: left out for a chore under no heading, and under "Other".
export function AddChoreButton({ headingName, onClick }) {
  return (
    <AddButton
      name={headingName ? `Add a chore to ${headingName}` : 'Add a chore'}
      onClick={onClick}
      className="mt-1"
    >
      Add a chore
    </AddButton>
  )
}

// floorName: null in a home with one floor.
export function AddRoomButton({ floorName, onClick }) {
  return (
    <AddButton
      name={floorName ? `Add a room to ${floorName}` : 'Add a room'}
      onClick={onClick}
      className="font-marker text-[min(1.625rem,11vw)]/[1.15] text-muted"
    >
      Add a room
    </AddButton>
  )
}

export function AddFloorButton({ onClick }) {
  return (
    <div className="border-b-3 border-ink/30 pb-1">
      <AddButton
        name="Add a floor"
        onClick={onClick}
        className="font-marker text-[min(1.875rem,12.5vw)]/[1.2] text-muted"
      >
        Add a floor
      </AddButton>
    </div>
  )
}

function AddButton({ name, onClick, className, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={name}
      aria-haspopup="dialog"
      className={`button-text ${className}`}
    >
      <PlusIcon />
      <span className="min-w-0 break-words">{children}</span>
    </button>
  )
}
