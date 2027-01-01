// What the app remembers on this phone (localStorage). For each person, one entry per person id,
// like { "1": "month" }:
// - chorelog.usual: the order of "Your usual". One of a trial is under "7 trial".
// - chorelog.pointsPeriod: the period of the points, picked last on Points or on Chores.
// - chorelog.howOften: the period picked last on How often.
// - chorelog.lastAccess: the household and the role of the last visit.
// - chorelog.notLogged: the logs that are on their way or got no answer.
// And for the phone itself, chorelog.hadLogin: somebody logged in on it.
//
// A browser can block site data, and then localStorage throws: the app remembers nothing, and
// each visit starts anew.

const HAD_LOGIN = 'chorelog.hadLogin'
// Any of these is from a person who was logged in, maybe before HAD_LOGIN was kept.
const SIGNS_OF_A_LOGIN = [HAD_LOGIN, 'chorelog.usual', 'chorelog.pointsPeriod', 'chorelog.howOften']

function readAll(name) {
  try {
    return JSON.parse(localStorage.getItem(name)) ?? {}
  } catch {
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
    // Site data is blocked.
  }
}

export function rememberLogin() {
  try {
    localStorage.setItem(HAD_LOGIN, 'yes')
  } catch {
    // Site data is blocked.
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
