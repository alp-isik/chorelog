// The answer of GET /rooms/:id/stats in the shape that ChoreShares draws: the chores done in the
// room take the place of the names on the list of a chore.

import { nameWithPlace } from '../rooms/choreGroups'

// A chore with the name of another one in this list has its place too. home: what useHome returns.
export function roomShares(stats, home) {
  const options = stats.tasks.map((task) => ({ ...task, label: nameWithPlace(task, home) }))
  return { ...stats, options }
}
