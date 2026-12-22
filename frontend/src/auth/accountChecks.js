// Checks for the fields of an account, done in the browser, so the answer comes at once. The
// API checks them again. A problem is { field, text }, or null for none.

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

export function checkCurrentPassword(password) {
  if (!password) {
    return { field: 'current', text: 'Type your current password.' }
  }
  return null
}
