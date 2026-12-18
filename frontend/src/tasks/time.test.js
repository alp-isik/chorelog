import { describe, expect, it } from 'vitest'
import { lastDoneText, makeTimeFormat } from './time'

// 02:22 in the morning, in the device's own time zone.
const earlyMorning = new Date(2026, 11, 8, 2, 22)

describe('the time of a log', () => {
  it('has no leading zero in a 12-hour language', () => {
    // Intl puts a narrow space before AM in new versions, a plain one in old ones.
    expect(makeTimeFormat('en-US').format(earlyMorning).replace(/\s/g, ' ')).toBe('2:22 AM')
  })

  it('keeps 2 digits in a 24-hour language', () => {
    expect(makeTimeFormat('nb-NO').format(earlyMorning)).toBe('02:22')
    expect(makeTimeFormat('en-GB').format(earlyMorning)).toBe('02:22')
  })
})

describe('when a chore was last done', () => {
  const now = new Date(2026, 11, 18, 0, 30)

  it('counts days on the calendar, so last night is yesterday', () => {
    expect(lastDoneText(new Date(2026, 11, 18, 0, 5).toISOString(), now)).toBe('Last done today')
    expect(lastDoneText(new Date(2026, 11, 17, 23, 0).toISOString(), now)).toBe(
      'Last done yesterday',
    )
    expect(lastDoneText(new Date(2026, 11, 6, 12, 0).toISOString(), now)).toBe(
      'Last done 12 days ago',
    )
  })

  it('says so when it was never logged', () => {
    expect(lastDoneText(null, now)).toBe('Never logged')
  })
})
