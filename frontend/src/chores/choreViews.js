// The choices of "Show" on Chores (ViewPicker.jsx).

import { groupByCategory } from '../categories/groupByCategory'

// The choices for these chores: All, Not done in a while, and each category
// when there are 2 or more.
export function choreViews(tasks) {
  const groups = groupByCategory(tasks)
  return [
    { id: 'all', name: 'All' },
    { id: 'stale', name: 'Not done in a while' },
    ...(groups.length > 1 ? groups.map(({ id, name }) => ({ id, name })) : []),
  ]
}
