// Who may take a log back: for 30 days after it was typed in, its maker and an
// admin. The API checks the same rules.

import { isAdmin } from '../auth/roles'

// The same as REMOVE_DAYS in the API (backend/services/completion.js).
const REMOVE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000

export function canRemove(log, user) {
  const isYoung = Date.now() - new Date(log.createdAt).getTime() < REMOVE_WINDOW_MS
  if (isYoung && (log.user.id === user.id || isAdmin(user))) {
    return true
  }
  return false
}
