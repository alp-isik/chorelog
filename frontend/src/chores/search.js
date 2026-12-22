// The search over the chore list: a chore matches when its name, its
// category or one of its active options holds the search text. Letter case
// and spaces around the text don't count.

import { activeOptions } from './chorePoints'

// The text holds the search text. An empty search matches all.
export function matchesText(text, search) {
  if (text.toLowerCase().includes(search.trim().toLowerCase())) {
    return true
  }
  return false
}

export function matchesSearch(task, search) {
  if (matchesText(task.name, search) || matchesText(task.category?.name ?? '', search)) {
    return true
  }
  return activeOptions(task).some((option) => matchesText(option.label, search))
}
