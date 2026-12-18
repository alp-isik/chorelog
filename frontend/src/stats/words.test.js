import { describe, expect, it } from 'vitest'
import { percentText } from './words'

describe('a share in percent', () => {
  it('rounds to a whole number', () => {
    expect(percentText(2, 3)).toBe('67%')
    expect(percentText(5, 5)).toBe('100%')
  })

  it('never says 0% for a small part, or 100% for less than all', () => {
    expect(percentText(1, 300)).toBe('under 1%')
    expect(percentText(299, 300)).toBe('over 99%')
  })
})
