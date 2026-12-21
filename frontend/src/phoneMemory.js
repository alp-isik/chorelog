// What the app remembers on this phone for each person, by name: the order of
// "Your usual" (chorelog.usual), the period of the points, picked last on
// Household or on the note on Chores (chorelog.pointsPeriod), and the one on How
// often (chorelog.howOften). One entry per person id: { "1": "month" }.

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
