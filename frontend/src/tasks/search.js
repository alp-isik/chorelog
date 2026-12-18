// The search over the chore list: a chore matches when its name, or the
// name of one of its active options, holds the search text. Letter case
// and spaces around the text don't count.

function holds(text, query) {
  if (text.toLowerCase().includes(query)) {
    return true
  }
  return false
}

export function matchesSearch(task, search) {
  const query = search.trim().toLowerCase()
  if (query === '') {
    return true
  }
  if (holds(task.name, query)) {
    return true
  }
  return task.options.some((option) => option.isActive && holds(option.label, query))
}
