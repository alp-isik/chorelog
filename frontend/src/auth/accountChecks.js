// Checks for the fields of an account, done in the browser, so the answer comes at once. The
// API checks them again. A problem is { field, text }, or null for none.

import { actionError } from '../api/useActionError'

export const MIN_PASSWORD = 8

export function checkEmail(email) {
  if (!email.trim()) {
    return { field: 'email', text: 'Type an email address.' }
  }
  // Something, an @, something, a dot, something: "alp@test.com".
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
    return { field: 'email', text: 'That is not a valid email.' }
  }
  return null
}

// The API sends only a text with an error, and no field. These are the words it uses for each
// field. The current password first: its words hold those of the new one.
const FIELD_WORDS = {
  current: 'current password',
  email: 'email',
  password: 'password',
  name: 'name',
}

// What the API refused, at its field: { field, text }. fields: the ones that the form has. A
// text about no one of them, like a lost connection, has no field.
export function accountProblem(error, fields) {
  const isRefused = error.status === 400 || error.status === 409
  const text = error.message.toLowerCase()
  const field = Object.keys(FIELD_WORDS).find((name) => text.includes(FIELD_WORDS[name]))
  if (isRefused && fields.includes(field)) {
    return { field, text: error.message }
  }
  return actionError(error)
}

// The new password, typed twice (NewPasswordFields).
export function checkNewPassword({ password, again }) {
  if (password.length < MIN_PASSWORD) {
    return {
      field: 'password',
      text: `The new password needs at least ${MIN_PASSWORD} characters.`,
    }
  }
  if (password !== again) {
    return { field: 'again', text: "The new passwords don't match." }
  }
  return null
}

export function checkCurrentPassword(password) {
  if (!password) {
    return { field: 'current', text: 'Type your current password.' }
  }
  return null
}
