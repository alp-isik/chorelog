// Every call to the ChoreLog API goes through apiRequest. It adds the
// token, reads the JSON answer and turns every failure into an ApiError.

import { tellChangeWorked } from './useActionError'

const TOKEN_KEY = 'chorelog.token'

// Longer than a slow answer on a bad connection. Then the person gets to try
// again: nothing on the screen waits for good.
export const TIME_LIMIT_MS = 15 * 1000

// A browser can refuse to save the token: site data is blocked, or the
// storage is full. Then the token is kept here, and the login lasts until
// the page closes.
let tokenInMemory = null

export function getToken() {
  if (tokenInMemory) {
    return tokenInMemory
  }
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function saveToken(token) {
  // Clear first, so an old token is never left behind if the save fails.
  clearToken()
  try {
    localStorage.setItem(TOKEN_KEY, token)
  } catch {
    tokenInMemory = token
  }
}

export function clearToken() {
  tokenInMemory = null
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {
    // Site data is blocked: the token was only in memory.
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

// The auth code sets these. 401: the token is no longer good, or gone.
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
  const token = getToken()
  const headers = {}
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }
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

  // A token that was replaced while the request ran (a password change on this
  // phone) is old, but the new one is still good. No token: another tab logged
  // out, or a wrong password at login, which AuthProvider leaves alone.
  if (response.status === 401 && getToken() === token) {
    authHandlers.onUnauthorized()
  }
  if (response.status === 403) {
    authHandlers.onForbidden({ isChange: method !== 'GET' })
  }

  const message = data?.error ?? 'ChoreLog is not answering. Try again later.'
  throw new ApiError(response.status, message)
}
