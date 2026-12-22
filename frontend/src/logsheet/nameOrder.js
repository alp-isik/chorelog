// Which names the log sheet shows, and in which order. A name is an option of the
// chore. A kind (Pasta) is a name with others under it.

import { matchesText } from '../chores/search'
import { keepPlaces } from '../chores/usualChores'

// The kind that takes what has no other place. It is always the last one.
export const OTHER_KIND = 'other'

// How often each name was logged lately: Map(id -> times). A kind counts the names under
// it too.
export function countUses(options) {
  return new Map(
    options.map((option) => [
      option.id,
      options
        .filter((other) => other === option || other.parentId === option.id)
        .reduce((total, other) => total + other.timesLately, 0),
    ]),
  )
}

// The first screen. Each name keeps its place, and passes another one only when it is
// clearly ahead, like in "Your usual". So a kind that nobody makes sinks under "More",
// and one log never moves a tile.
export function firstNames(options, uses) {
  const names = options.filter((option) => !option.parentId && option.kindKey !== OTHER_KIND)
  const counted = names.map((option) => ({ ...option, times: uses.get(option.id) ?? 0 }))
  const ordered = keepPlaces(
    counted,
    names.map((option) => option.id),
  )
  return [
    ...ordered.map(({ id }) => names.find((option) => option.id === id)),
    ...options.filter((option) => option.kindKey === OTHER_KIND),
  ]
}

// The names under a kind, the ones used most first.
export function namesUnder(kind, options, uses) {
  const usesOf = (option) => uses.get(option.id) ?? 0
  return options
    .filter((option) => option.parentId === kind.id)
    .sort((a, b) => usesOf(b) - usesOf(a))
}

// The names with the typed text in them, the ones that start with it first.
export function findNames(options, typed) {
  const text = typed.trim().toLowerCase()
  const startsWith = (option) => option.label.toLowerCase().startsWith(text)
  return options
    .filter((option) => matchesText(option.label, typed))
    .sort((a, b) => startsWith(b) - startsWith(a) || a.label.localeCompare(b.label))
}
