// What the row over the chores can show (ChoiceRow in ChoresPage).

import { groupByCategory } from '../categories/groupByCategory'

// In edit mode.
export const EDIT_VIEWS = [
  { id: 'all', name: 'All' },
  { id: 'archived', name: 'Archived' },
  { id: 'noPoints', name: 'No points' },
  { id: 'stale', name: 'Not done in a while' },
]

// In the list to log from: All, Not done in a while, and each category
// when there are 2 or more.
export function choreViews(tasks) {
  const groups = groupByCategory(tasks)
  return [
    { id: 'all', name: 'All' },
    { id: 'stale', name: 'Not done in a while' },
    ...(groups.length > 1 ? groups.map(({ id, name }) => ({ id, name })) : []),
  ]
}
