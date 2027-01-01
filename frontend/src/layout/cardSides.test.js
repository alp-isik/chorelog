import { describe, expect, it } from 'vitest'
import { cardHeight, sidesOf } from './cardSides'

describe('the side of a card on a wide window', () => {
  it('goes left, right, left, right for cards of about the same height', () => {
    expect(sidesOf([300, 280, 320, 300])).toEqual(['left', 'right', 'left', 'right'])
  })

  it('gives a single card both columns', () => {
    expect(sidesOf([300])).toEqual(['both'])
    expect(sidesOf([])).toEqual([])
  })

  it('puts a card under the one before it when the other column is a lot longer', () => {
    expect(sidesOf([900, 200, 200, 200])).toEqual(['left', 'right', 'right', 'right'])
    // After three on the right, the two columns end at the same height.
    expect(sidesOf([900, 300, 300, 300, 300])).toEqual(['left', 'right', 'right', 'right', 'left'])
  })

  it('moves no other card for one that only edit mode has', () => {
    expect(sidesOf([300, null, 300, 300])).toEqual(['left', 'left', 'right', 'left'])
    expect(sidesOf([null, 300, 300])).toEqual(['both', 'left', 'right'])
  })

  it('keeps a single card over both columns when edit mode adds others', () => {
    expect(sidesOf([300, null, null])).toEqual(['both', 'both', 'both'])
    expect(sidesOf([null, 300])).toEqual(['both', 'both'])
  })

  it('counts two small rows as one line', () => {
    expect(cardHeight(2, 3)).toBe(cardHeight(2, 4))
    expect(cardHeight(2, 5)).toBeGreaterThan(cardHeight(2, 4))
  })
})
