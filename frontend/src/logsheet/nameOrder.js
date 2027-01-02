// Which names the log sheet shows, and in which order. A name is an option of the
// chore. A kind (Pasta) is a name with others under it: only a dinner has them.

import { matchesText } from '../chores/search'
import { keepPlaces } from '../chores/usualChores'

// The kind that takes what has no other place. It is always the last one.
export const OTHER_KIND = 'other'
// These log at once, until an admin moves a dish into them.
const ONE_TAP_KINDS = ['takeaway', 'leftovers']

export function listHasKinds(options) {
  return options.some((option) => option.kindKey)
}

// A tap on this name opens the names under it, and does not log. A kind opens also when it is
// empty, so a dish can be added in it.
export function opensNames(option, options) {
  if (options.some((other) => other.parentId === option.id)) {
    return true
  }
  return listHasKinds(options) && !option.parentId && !ONE_TAP_KINDS.includes(option.kindKey)
}

// The name that the button of an open kind ("Just pasta") logs, or null for a log without one. "Other"
// says nothing about a dinner, so that log has no name. kind: null on the first screen.
export function nameOfKind(kind) {
  return kind?.kindKey === OTHER_KIND ? null : kind
}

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
  const places = names.map((option) => option.id)
  const other = options.filter((option) => option.kindKey === OTHER_KIND)
  return [...keepPlaces(counted, places), ...other]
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
