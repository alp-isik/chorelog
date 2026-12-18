import { describe, expect, it } from 'vitest'
import { dayBefore, dayHeading, dayKey, lastDoneText, makeTimeFormat } from './time'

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

// 18 December 2026, 00:30 in Oslo, where it is UTC+1. In UTC it is still the 17th.
const now = new Date('2026-12-17T23:30:00Z')

describe('when a chore was last done', () => {
  it("counts days on the household's calendar, so last night is yesterday", () => {
    const text = (isoText) => lastDoneText(isoText, 'Europe/Oslo', now)
    expect(text('2026-12-17T23:05:00Z')).toBe('Last done today')
    expect(text('2026-12-17T22:00:00Z')).toBe('Last done yesterday')
    expect(text('2026-12-06T11:00:00Z')).toBe('Last done 12 days ago')
    expect(lastDoneText('2026-12-17T22:00:00Z', 'UTC', now)).toBe('Last done today')
  })

  it('counts over a clock change', () => {
    // Oslo moved its clocks on Sunday 29 March 2026 (a 23-hour day).
    const after = new Date('2026-03-30T08:00:00Z')
    expect(lastDoneText('2026-03-28T22:30:00Z', 'Europe/Oslo', after)).toBe('Last done 2 days ago')
  })

  it('says so when it was never logged', () => {
    expect(lastDoneText(null, 'Europe/Oslo', now)).toBe('Never logged')
  })
})

describe('days', () => {
  it('finds the day of a moment in a time zone, and the day before', () => {
    expect(dayKey(now, 'Europe/Oslo')).toBe('2026-12-18')
    expect(dayKey(now, 'UTC')).toBe('2026-12-17')
    expect(dayBefore('2026-03-01')).toBe('2026-02-28')
  })

  it('names a day: Today, Yesterday, or the date, with the year when it is another one', () => {
    expect(dayHeading('2026-12-18', 'Europe/Oslo', now)).toBe('Today')
    expect(dayHeading('2026-12-17', 'Europe/Oslo', now)).toBe('Yesterday')
    // The order of the parts follows the device's language.
    expect(dayHeading('2026-12-16', 'Europe/Oslo', now)).toMatch(
      /^(?=.*Wednesday)(?=.*16)(?!.*2026)/,
    )
    expect(dayHeading('2025-12-18', 'Europe/Oslo', now)).toMatch(
      /^(?=.*Thursday)(?=.*18)(?=.*2025)/,
    )
  })
})
