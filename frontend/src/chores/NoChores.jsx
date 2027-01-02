// What the Chores page says with nothing to show: the household has no chores yet, or no
// chore matches the search. An admin can add one, a member reads who can.

import AddChore from '../editmode/AddChore'
import { adminNames } from '../auth/roles'
import { useAuth } from '../auth/useAuth'

export function NoChoresYet({ canEdit, members, onAddFirst }) {
  const { user } = useAuth()
  if (!canEdit) {
    return (
      <p className="mt-4 text-lg break-words text-muted">
        No chores yet. Ask {adminNames(user, members)} to add some.
      </p>
    )
  }
  return (
    <div className="mt-4 text-lg text-muted">
      No chores yet.
      <button
        type="button"
        onClick={onAddFirst}
        className="button-primary mt-3 block w-fit text-base"
      >
        Add the first one
      </button>
    </div>
  )
}

// name: the searched text. chores: the chores that are there. isPlace: a room or a floor has this name,
// so nobody wants a chore with it. foundPlaces: rooms or floors match, and show over this. hasClose: so do
// chores with some of the words. onAdded gets the chore that an admin adds with that name.
export function NoChoreMatches({
  name,
  chores,
  isPlace,
  foundPlaces,
  hasClose,
  canEdit,
  members,
  onAdded,
}) {
  const { user } = useAuth()
  const texts = [
    hasClose ? null : 'No chores match.',
    canEdit || isPlace ? null : `Ask ${adminNames(user, members)} to add it.`,
  ].filter(Boolean)
  return (
    <div className="mt-4">
      {!foundPlaces && texts.length > 0 && (
        <p className="text-lg break-words text-muted">{texts.join(' ')}</p>
      )}
      {canEdit && !isPlace && <AddChore chores={chores} name={name} onAdded={onAdded} />}
    </div>
  )
}
