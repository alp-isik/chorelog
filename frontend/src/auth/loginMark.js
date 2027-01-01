// The login itself is a cookie that no script can read. So the phone keeps a mark next to it,
// which only says that there is a login. Each new login and each new password makes another mark:
// so an answer to an older login shows (api/request.js), and the other tabs notice a log out.

const LOGIN_KEY = 'chorelog.login'

// For a browser that can't save the mark (site data is blocked, or the storage is full): then
// the login lasts until the page closes.
let loginInMemory = null

// How the mark of a trial starts: a trial that is over reads other words than a login that ended,
// also on a page that was just opened.
const TRIAL = 'trial-'

export function getLogin() {
  if (loginInMemory) {
    return loginInMemory
  }
  try {
    return localStorage.getItem(LOGIN_KEY)
  } catch {
    return null
  }
}

export function isTrialLogin() {
  return getLogin()?.startsWith(TRIAL) ?? false
}

export function markLogin({ isTrial = false } = {}) {
  const mark = `${isTrial ? TRIAL : ''}${Date.now()}-${Math.random()}`
  // Over the old one, not after a clear: another tab would see no mark for a moment, and log out.
  loginInMemory = null
  try {
    localStorage.setItem(LOGIN_KEY, mark)
  } catch {
    // The old one may still be there.
    clearLogin()
    loginInMemory = mark
  }
}

export function clearLogin() {
  loginInMemory = null
  try {
    localStorage.removeItem(LOGIN_KEY)
  } catch {
    // Site data is blocked: the mark was only in memory.
  }
}
