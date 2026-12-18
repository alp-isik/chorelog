// What the app remembers on this phone for each person, by name: the order of
// "Your usual" (chorelog.usual), and the period picked last on Household
// (chorelog.period), on How often (chorelog.howOften) and on the points note on
// Chores (chorelog.notePeriod). One entry per person id: { "1": "month" }.

function readAll(name) {
  try {
    return JSON.parse(localStorage.getItem(name)) ?? {}
  } catch {
    // Site data is blocked: each visit starts anew.
    return {}
  }
}

// The value, or undefined when nothing was kept.
export function readFromPhone(name, userId) {
  return readAll(name)[userId]
}

export function keepOnPhone(name, userId, value) {
  try {
    localStorage.setItem(name, JSON.stringify({ ...readAll(name), [userId]: value }))
  } catch {
    // The same: nothing to keep it in.
  }
}
