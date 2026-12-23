// Sends a new chore. Each one carries a random id (requestId). When the answer gets lost,
// nobody knows if it was saved. The next try of the same thing sends the same id, and the API
// gives back the first one, so nothing is saved twice. After an answer, the same tap is a new
// one. A log has its own way (chores/notLogged.js).

import { apiRequest } from './request'

// Later than this, the same tap is more likely a new one than a retry.
const RETRY_MS = 10 * 60 * 1000

// What failed last, by path and body: { requestId, at }.
const failedTries = new Map()

// Not crypto.randomUUID(): a phone that opens the dev server by its network
// address has no https, and then that does not exist.
export function newRequestId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function postOnce(path, body) {
  const key = `${path} ${JSON.stringify(body)}`
  const failed = failedTries.get(key)
  const isRetry = failed !== undefined && Date.now() - failed.at < RETRY_MS
  const requestId = isRetry ? failed.requestId : newRequestId()
  failedTries.delete(key)

  try {
    return await apiRequest(path, { method: 'POST', body: { ...body, requestId } })
  } catch (error) {
    failedTries.set(key, { requestId, at: Date.now() })
    throw error
  }
}
