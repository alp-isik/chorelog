// Who may take a log back: for 30 days after it was typed in, its maker and an
// admin. The API checks the same rules.
//
// canRemove: this one log. canRemoveSome: one of the logs of a list, so the list
// has the pencil of edit mode.

import { isAdmin } from '../auth/roles'

// The same as REMOVE_DAYS in the API (backend/services/completion.js).
const REMOVE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000

function isYoung(log) {
  return Date.now() - new Date(log.createdAt).getTime() < REMOVE_WINDOW_MS
}

export function canRemove(log, user) {
  if (isYoung(log) && (log.user.id === user.id || isAdmin(user))) {
    return true
  }
  return false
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
