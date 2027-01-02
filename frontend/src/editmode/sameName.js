// The note under the name of a new chore: the list has one with this name already, and where it
// stands. It has one line (NameIdeas.jsx), so it is short. Only a note, as two chores may have the same
// name. An archived one does not count: it is not in the list.

import { isSameLabel } from '../chores/optionNames'
import { groupsOfHome } from '../rooms/choreGroups'

// The words, or null. name: as typed so far. chores: the chores of the list.
export function sameNameText(name, chores, home) {
  const same = chores.filter((chore) => isSameLabel(chore.name, name))
  if (same.length === 0) {
    return null
  }
  const groups = groupsOfHome(chores, home)
  const hasHeadings = groups.length > 1 || groups[0].id !== 'none'
  const found = groups.filter((group) => group.chores.some((chore) => same.includes(chore)))
  if (!hasHeadings || found.length === 0) {
    return 'You have this already.'
  }
  return found.length === 1
    ? `You have this under ${found[0].name}.`
    : `You have this in ${found.length} places.`
}
