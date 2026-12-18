// The last order of "Your usual", so a chore has the same place on the next
// visit. Kept on this phone, for each person: { "1": [4, 9, 2] }, chore ids in
// order. Chores saves it, Profile only reads it.

const KEY = 'chorelog.usual'

function readAll() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {}
  } catch {
    // Site data is blocked: the order starts anew on each visit.
    return {}
  }
}

export function readUsualOrder(userId) {
  return readAll()[userId] ?? []
}

export function saveUsualOrder(userId, choreIds) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [userId]: choreIds }))
  } catch {
    // The same: nothing to keep it in.
  }
}
