import { describe, expect, it } from 'vitest'
import { percentTexts } from './words'

describe('the shares in percent', () => {
  it('are whole numbers that add up to 100', () => {
    expect(percentTexts([2, 1])).toEqual(['67%', '33%'])
    expect(percentTexts([5])).toEqual(['100%'])
    // 57.5 and 42.5: rounded one by one they are 58 and 43.
    expect(percentTexts([23, 17])).toEqual(['58%', '42%'])
    expect(percentTexts([1, 1, 1])).toEqual(['34%', '33%', '33%'])
  })

  it('never say 0% for a small part, or 100% for less than all', () => {
    expect(percentTexts([299, 1])).toEqual(['over 99%', 'under 1%'])
    expect(percentTexts([298, 1, 1])).toEqual(['over 99%', 'under 1%', 'under 1%'])
  })
})
