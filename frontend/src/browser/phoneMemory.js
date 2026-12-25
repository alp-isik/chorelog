// What the app remembers on this phone for each person, by name: the order of
// "Your usual" (chorelog.usual), the period of the points, picked last on
// Points or on the note on Chores (chorelog.pointsPeriod), and the one on How
// often (chorelog.howOften), the household and the role of the last visit
// (chorelog.lastAccess), and the logs that are on their way or got no answer
// (chorelog.notLogged). One entry per person id: { "1": "month" }. And, for the phone itself, that somebody logged in on it (chorelog.hadLogin).

const HAD_LOGIN = 'chorelog.hadLogin'
// Any of these is from a person who was logged in, maybe before HAD_LOGIN was kept.
const SIGNS_OF_A_LOGIN = [HAD_LOGIN, 'chorelog.usual', 'chorelog.pointsPeriod', 'chorelog.howOften']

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

// An older version of the app kept the login itself here, where any script could read it. It does
// not work any more, so the person logs in once again.
export function forgetOldLogin() {
  try {
    localStorage.removeItem('chorelog.token')
  } catch {
    // The same.
  }
}

export function rememberLogin() {
  try {
    localStorage.setItem(HAD_LOGIN, 'yes')
  } catch {
    // The same.
  }
}

// False on a phone where nobody logged in before: a new person. A phone that blocks site
// data can't tell, so it counts as true.
export function hadLogin() {
  try {
    return SIGNS_OF_A_LOGIN.some((name) => localStorage.getItem(name) !== null)
  } catch {
    return true
  }
}
