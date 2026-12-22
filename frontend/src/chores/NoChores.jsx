// What the Chores page says with nothing to show: the household has no chores yet, or no
// chore matches the search. An admin can add one, a member reads who can.

import AddMissingChore from '../admin/AddMissingChore'
import { isAdmin } from '../auth/roles'

// "Kim or Sam". members: the people in the household, or undefined when they did not load.
function adminNames(members = []) {
  const names = members.filter(isAdmin).map((member) => member.username)
  if (names.length === 0) {
    return 'an admin'
  }
  return new Intl.ListFormat('en', { type: 'disjunction' }).format(names)
}

export function NoChoresYet({ canEdit, members, onAddFirst }) {
  if (!canEdit) {
    return (
      <p className="mt-4 text-lg break-words text-muted">
        No chores yet. Ask {adminNames(members)} to add some.
      </p>
    )
  }
  return (
    <div className="mt-4 text-lg text-muted">
      No chores yet.
      <button
        type="button"
        onClick={onAddFirst}
        className="button-outline mt-3 block w-fit text-base text-ink"
      >
        Add the first one
      </button>
    </div>
  )
}

// name: the searched text. onAdded gets the chore that an admin adds with that name.
export function NoChoreMatches({ name, canEdit, members, onAdded }) {
  return (
    <div className="mt-4">
      <p className="text-lg break-words text-muted">
        No chores match.
        {!canEdit && ` Ask ${adminNames(members)} to add it.`}
      </p>
      {canEdit && <AddMissingChore name={name} onAdded={onAdded} />}
    </div>
  )
}
