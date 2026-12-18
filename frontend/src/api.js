// Every call to the ChoreLog API goes through apiRequest. It adds the
// token, reads the JSON answer and turns every failure into an ApiError.

const TOKEN_KEY = 'chorelog.token'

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
    // 0 when the server could not be reached at all.
    this.status = status
  }
}

// The auth code sets these. 401: the token is no longer good, or gone.
// 403: the role or the household changed, so the user must be loaded again.
let authHandlers = { onUnauthorized() {}, onForbidden() {} }

export function setAuthHandlers(handlers) {
  authHandlers = handlers
}

export async function apiRequest(path, { method = 'GET', body } = {}) {
  const token = getToken()
  const headers = {}
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  let response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, "Can't reach ChoreLog. Check your connection.")
  }

  // When the API is down, the dev proxy answers with a body that is not JSON.
  const data = await response.json().catch(() => null)

  if (response.ok) {
    return data
  }

  // A token that was replaced while the request ran (a password change on this
  // phone) is old, but the new one is still good. No token: another tab logged
  // out, or a wrong password at login, which AuthProvider leaves alone.
  if (response.status === 401 && getToken() === token) {
    authHandlers.onUnauthorized()
  }
  if (response.status === 403) {
    authHandlers.onForbidden()
  }

  const message = data?.error ?? 'ChoreLog is not answering. Try again later.'
  throw new ApiError(response.status, message)
}
