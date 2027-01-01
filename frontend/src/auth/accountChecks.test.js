import { describe, expect, it } from 'vitest'
import { checkNewAccount, checkNewPassword } from './accountChecks'

describe('a password that the API refuses as too long', () => {
  // The words of the API (backend/tests/auth.test.js).
  const tooLong = {
    field: 'password',
    text: 'The password is too long. The limit is 72 bytes, about 72 letters.',
  }
  const ofAccount = (password) =>
    checkNewAccount({ username: 'Alp', email: 'alp@example.com', password })
  const ofChange = (password) => checkNewPassword({ password, again: password })

  it.each([
    ['72 letters', 'a'.repeat(72), []],
    ['73 letters', 'a'.repeat(73), [tooLong]],
    // "ş" has 2 bytes.
    ['36 of "ş"', 'ş'.repeat(36), []],
    ['37 of "ş"', 'ş'.repeat(37), [tooLong]],
  ])('is told before the send: %s', (_, password, problems) => {
    expect(ofAccount(password)).toEqual(problems)
    expect(ofChange(password)).toEqual(problems)
  })
})
