// Who may take a log back: for 30 days after it was typed in, its maker and an
// admin. Its maker may also change its day, for as long. The API checks the same rules.
//
// canRemove: this one log. canRemoveSome: one of the logs of a list, so its rows have the room
// for a button. hasPencil: the list has edit mode, also when its logs are too old to remove:
// edit mode says why.

import { isAdmin } from '../auth/roles'

// The same as REMOVE_DAYS in the API (backend/services/changeCompletion.js).
const REMOVE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000

function isYoung(log) {
  return Date.now() - new Date(log.createdAt).getTime() < REMOVE_WINDOW_MS
}

// Theirs to remove, if it is not too old.
export function isTheirs(log, user) {
  return log.user.id === user.id || isAdmin(user)
}

export function canRemove(log, user) {
  return isYoung(log) && isTheirs(log, user)
}

// pages: what useLogPages returns. The logs behind "Show more" count too, while they can be
// young enough: else the pencil would come only after a tap on it. person: the list has only
// the logs of this person, or null.
export function canRemoveSome({ logs, hasMore, error }, user, person = null) {
  if (error) {
    return false
  }
  if (logs.some((log) => canRemove(log, user))) {
    return true
  }
  const canHaveOwn = person === null || person === user.id
  // No last one: every log on the page was removed just now.
  const last = logs.at(-1)
  return hasMore && canHaveOwn && (!last || isYoung(last))
}

export function hasPencil(pages, user, person = null) {
  if (pages.error) {
    return false
  }
  return canRemoveSome(pages, user, person) || pages.logs.some((log) => isTheirs(log, user))
}
