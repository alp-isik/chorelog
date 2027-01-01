// Checks for the fields of an account, done in the browser, so the answer comes at once. The
// API checks them again. A problem is { field, text }, or null for none. A check of more than one
// field returns a list, so a person sees all that is wrong at once.

import { MAX_PASSWORD_BYTES, MIN_PASSWORD } from '../api/limits'
import { actionError } from '../api/useActionError'

export const EMPTY_USERNAME = 'Type your name.'

// emptyText: what to say when nothing is typed.
export function checkEmail(email, emptyText = 'Type your email.') {
  if (!email.trim()) {
    return { field: 'email', text: emptyText }
  }
  // Something, an @, something, a dot, something: "alp@test.com".
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
    return { field: 'email', text: 'That is not a valid email.' }
  }
  return null
}

// The fields of a new account (NewAccountFields).
export function checkNewAccount({ username, email, password }) {
  return [checkUsername(username), checkEmail(email), checkFirstPassword(password)].filter(Boolean)
}

function checkUsername(username) {
  return username.trim() ? null : { field: 'name', text: EMPTY_USERNAME }
}

// A problem for a password that the API refuses as too long, in its words, or null.
function checkPasswordBytes(password) {
  if (new TextEncoder().encode(password).length <= MAX_PASSWORD_BYTES) {
    return null
  }
  return {
    field: 'password',
    text: `The password is too long. The limit is ${MAX_PASSWORD_BYTES} bytes, about ${MAX_PASSWORD_BYTES} letters.`,
  }
}

function checkFirstPassword(password) {
  if (!password) {
    return { field: 'password', text: 'Type a password.' }
  }
  if (password.length < MIN_PASSWORD) {
    return { field: 'password', text: `The password needs at least ${MIN_PASSWORD} characters.` }
  }
  return checkPasswordBytes(password)
}

// The API sends only a text with an error, and no field. These are the words it uses for each
// field. The current password first: its words hold those of the new one.
const FIELD_WORDS = {
  current: 'current password',
  email: 'email',
  password: 'password',
  name: 'name',
}

// What the API refused, at its field: { field, text, isTaken }. fields: the ones that the form has.
// isTaken: someone has it already, like an email with an account. A text about no one of them, like
// a lost connection, has no field.
export function accountProblem(error, fields) {
  const isRefused = error.status === 400 || error.status === 409
  const text = error.message.toLowerCase()
  const field = Object.keys(FIELD_WORDS).find((name) => text.includes(FIELD_WORDS[name]))
  if (isRefused && fields.includes(field)) {
    return { field, text: error.message, isTaken: error.status === 409 }
  }
  return actionError(error)
}

// The new password, typed twice (NewPasswordFields).
export function checkNewPassword({ password, again }) {
  const problems = []
  const tooLong = checkPasswordBytes(password)
  if (!password) {
    problems.push({ field: 'password', text: 'Type a new password.' })
  } else if (password.length < MIN_PASSWORD) {
    problems.push({
      field: 'password',
      text: `The new password needs at least ${MIN_PASSWORD} characters.`,
    })
  } else if (tooLong) {
    problems.push(tooLong)
  }
  if (!again) {
    problems.push({ field: 'again', text: 'Type the new password again.' })
  } else if (password !== again) {
    problems.push({ field: 'again', text: "The new passwords don't match." })
  }
  return problems
}

export function checkCurrentPassword(password) {
  if (!password) {
    return { field: 'current', text: 'Type your current password.' }
  }
  return null
}
