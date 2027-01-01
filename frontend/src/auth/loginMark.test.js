import { expect, it, vi } from 'vitest'
import { getLogin, markLogin } from './loginMark'

it('a new login never leaves the phone without a mark, or another tab would log out', () => {
  markLogin()
  const removed = vi.spyOn(Storage.prototype, 'removeItem')
  const before = getLogin()

  markLogin()

  expect(getLogin()).not.toBe(before)
  expect(removed).not.toHaveBeenCalled()
})
