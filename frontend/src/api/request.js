// Every call to the ChoreLog API goes through apiRequest. It reads the JSON answer and
// turns every failure into an ApiError. The browser adds the login by itself.

import { tellChangeWorked } from './useActionError'

const LOGIN_KEY = 'chorelog.login'

// Longer than a slow answer on a bad connection. Then the person gets to try
// again: nothing on the screen waits for good.
export const TIME_LIMIT_MS = 15 * 1000

// The login itself is a cookie that no script can read. So the phone keeps a mark next to it,
// which only says that there is a login. Each new login and each new password makes another mark:
// so an answer to an older login shows, and the other tabs notice a log out.
// When the browser can't save it (site data is blocked, or the storage is full), it is kept here,
// and the login lasts until the page closes.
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

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.name = 'ApiError'
    // 0 when no answer came: the server was not reached, or it took too long.
    this.status = status
  }
}

// The auth code sets these. 401: the login is no longer good, or gone.
// 403: the role or the household changed, so the user must be loaded again.
let authHandlers = { onUnauthorized() {}, onForbidden() {} }

export function setAuthHandlers(handlers) {
  authHandlers = handlers
}

// The JSON of an answer, or null when it is not JSON: no body at all, or the
// dev proxy that answers when the API is down. A body that stops halfway throws.
async function readJson(response) {
  try {
    return await response.json()
  } catch (error) {
    if (error instanceof SyntaxError) {
      return null
    }
    throw error
  }
}

// A change that got no answer may still be saved. A second try must not do it
// twice: a new log goes through sendLog, a new chore through postOnce, and for the others the
// API sees that it is done already.
export async function apiRequest(path, { method = 'GET', body, timeLimit = TIME_LIMIT_MS } = {}) {
  const login = getLogin()
  const headers = {}
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), timeLimit)
  let response
  let data
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: stop.signal,
    })
    data = await readJson(response)
  } catch {
    if (stop.signal.aborted) {
      throw new ApiError(0, 'ChoreLog did not answer in time. Try again.')
    }
    throw new ApiError(0, "Can't reach ChoreLog. Check your connection.")
  } finally {
    clearTimeout(timer)
  }

  if (response.ok) {
    if (method !== 'GET') {
      tellChangeWorked()
    }
    return data
  }

  // A login that was replaced while the request ran (a password change on this
  // phone) is old, but the new one is still good. No login: another tab logged
  // out, or a wrong password at login, which AuthProvider leaves alone.
  if (response.status === 401 && getLogin() === login) {
    authHandlers.onUnauthorized()
  }
  if (response.status === 403) {
    authHandlers.onForbidden({ isChange: method !== 'GET' })
  }

  const message = data?.error ?? 'ChoreLog is not answering. Try again later.'
  throw new ApiError(response.status, message)
}
