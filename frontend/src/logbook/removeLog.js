// Takes a log back at the API: Undo and Remove both use it. Returns the words for the message at
// the top. A log that someone else removed already is gone too, so that is no error: then the
// words are the API's. Throws what apiRequest throws for any other failure.

import { apiRequest } from '../api/request'
import { removedText } from './logMessages'

export async function removeLog(log, user, home) {
  try {
    await apiRequest(`/completions/${log.id}`, { method: 'DELETE' })
    return removedText(log, user, home)
  } catch (error) {
    if (error.status === 404) {
      return error.message
    }
    throw error
  }
}
