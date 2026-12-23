// What someone else took away from a person: their place in the household, or the admin
// role. The app says it where they land. The phone remembers the household and the role, so
// a person who opens the app a day later reads it too.

import { keepOnPhone, readFromPhone } from '../browser/phoneMemory'
import { isAdmin } from './roles'

const LAST_ACCESS = 'chorelog.lastAccess'

export function rememberAccess({ id, role, group }) {
  keepOnPhone(LAST_ACCESS, id, { role, group })
}

// { role, group }, or undefined on a phone where this person did not log in before.
export function lastAccess(userId) {
  return readFromPhone(LAST_ACCESS, userId)
}

// "You are not in Flat 4B any more, so that was not saved.", or null when nothing was taken
// away. before and after: { role, group }. notSaved: the API refused a change just now.
export function lostAccessText(before, after, notSaved) {
  const end = notSaved ? ', so that was not saved.' : '.'
  if (before?.group && before.group.id !== after.group?.id) {
    return `You are not in ${before.group.name} any more${end}`
  }
  if (before?.group && isAdmin(before) && !isAdmin(after)) {
    return `You are not an admin any more${end}`
  }
  return null
}
