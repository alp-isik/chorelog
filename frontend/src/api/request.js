// Every call to the ChoreLog API goes through apiRequest. It reads the JSON answer and
// turns every failure into an ApiError. The browser adds the login by itself.

import { getLogin } from '../auth/loginMark'
import { tellChangeWorked } from './useActionError'

// Longer than a slow answer on a bad connection. Then the person gets to try
// again: nothing on the screen waits for good.
export const TIME_LIMIT_MS = 15 * 1000

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.name = 'ApiError'
    // 0 when no answer came: the server was not reached, or it took too long.
    this.status = status
  }
}

// The API may have done the work all the same: only a refusal says that it did not.
export function isNoAnswer(error) {
  return error.status === 0 || error.status >= 500
}

// Over the limit for one address (429). It says nothing about the login or the page.
export function isTooMany(error) {
  return error.status === 429
}

// How many changes came to an end, also the ones that the API refused or did not answer: after
// each one, what was loaded before it may not be true any more (lastAnswers.js).
let changes = 0

export function changeCount() {
  return changes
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
    response = await fetch(`${import.meta.env.BASE_URL}api${path}`, {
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
    if (method !== 'GET') {
      changes += 1
    }
  }

  if (response.ok) {
    if (method !== 'GET') {
      tellChangeWorked()
    }
    return data
  }

  // A login that was replaced while the request ran (a password change on this
  // phone) is old, but the new one is still good. At login, a 401 is a wrong password, which
  // must not end the trial that someone with an invite is still in.
  if (response.status === 401 && path !== '/auth/login' && getLogin() === login) {
    authHandlers.onUnauthorized()
  }
  if (response.status === 403) {
    authHandlers.onForbidden({ isChange: method !== 'GET' })
  }

  const message = data?.error ?? 'ChoreLog is not answering. Try again later.'
  throw new ApiError(response.status, message)
}
