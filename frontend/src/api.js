// Every call to the ChoreSync API goes through apiRequest. It adds the
// token, reads the JSON answer and turns every failure into an ApiError.

const TOKEN_KEY = 'choresync.token'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function saveToken(token) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY)
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.name = 'ApiError'
    // 0 when the server could not be reached at all.
    this.status = status
  }
}

// The auth code sets these. 401: the token is no longer good.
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
    throw new ApiError(0, "Can't reach ChoreSync. Check your connection.")
  }

  // When the API is down, the dev proxy answers with a body that is not JSON.
  const data = await response.json().catch(() => null)

  if (response.ok) {
    return data
  }

  // A wrong password is a 401 too, but then no token was sent.
  if (response.status === 401 && token) {
    authHandlers.onUnauthorized()
  }
  if (response.status === 403) {
    authHandlers.onForbidden()
  }

  const message = data?.error ?? 'ChoreSync is not answering. Try again later.'
  throw new ApiError(response.status, message)
}
