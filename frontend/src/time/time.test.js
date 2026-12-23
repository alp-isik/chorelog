import { describe, expect, it, vi } from 'vitest'
import { monthText } from '../points/words'
import { periodText } from '../period/period'
import {
  dayBefore,
  dayHeading,
  dayKey,
  hasRealTime,
  lastDoneText,
  makeTimeFormat,
  noonIn,
  shortDayText,
} from './time'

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

describe('the short day of the last log', () => {
  const text = (isoText) => shortDayText(isoText, 'Europe/Oslo', now)

  it('is a word for today and yesterday, by the clock of the household', () => {
    expect(text('2026-12-17T23:05:00Z')).toBe('today')
    expect(text('2026-12-17T22:55:00Z')).toBe('yesterday')
  })

  it('is a date before that, with the year when it is another one', () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('nb-NO')
    expect(text('2026-12-03T17:00:00Z')).toBe('3 Dec')
    expect(text('2025-12-31T17:00:00Z')).toBe('31 Dec 2025')
  })
})

describe('days', () => {
  it('finds the day of a moment in a time zone, and the day before', () => {
    expect(dayKey(now, 'Europe/Oslo')).toBe('2026-12-18')
    expect(dayKey(now, 'UTC')).toBe('2026-12-17')
    expect(dayBefore('2026-03-01')).toBe('2026-02-28')
  })

  it('finds noon of a day in a time zone, in winter, in summer and far from UTC', () => {
    const noon = (key, timeZone) => noonIn(key, timeZone).toISOString()
    expect(noon('2026-12-17', 'Europe/Oslo')).toBe('2026-12-17T11:00:00.000Z')
    expect(noon('2026-07-17', 'Europe/Oslo')).toBe('2026-07-17T10:00:00.000Z')
    expect(noon('2026-12-17', 'Pacific/Kiritimati')).toBe('2026-12-16T22:00:00.000Z')
    expect(noon('2026-12-17', 'Pacific/Honolulu')).toBe('2026-12-17T22:00:00.000Z')
    expect(noon('2026-12-17', 'Asia/Kolkata')).toBe('2026-12-17T06:30:00.000Z')
    // The day the clocks change in Oslo: noon is summer time already.
    expect(noon('2026-03-29', 'Europe/Oslo')).toBe('2026-03-29T10:00:00.000Z')
  })

  it('knows noon sharp as "only the day is known"', () => {
    expect(hasRealTime(new Date('2026-12-17T11:00:00.000Z'), 'Europe/Oslo')).toBe(false)
    expect(hasRealTime(new Date('2026-12-17T11:00:07.000Z'), 'Europe/Oslo')).toBe(true)
    expect(hasRealTime(new Date('2026-12-17T11:00:00.000Z'), 'UTC')).toBe(true)
  })

  it('is in English on a phone in another language, and as the phone writes it in English', () => {
    const { DateTimeFormat } = Intl
    let phone = 'nb-NO'
    vi.spyOn(navigator, 'language', 'get').mockImplementation(() => phone)
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function format(locale, options) {
      return new DateTimeFormat(locale ?? phone, options)
    })
    const week = { period: 'week', since: '2026-12-06T23:00:00.000Z', timeZone: 'Europe/Oslo' }

    expect(dayHeading('2026-12-16', 'Europe/Oslo', now)).toBe('Wednesday 16 December')
    expect(periodText(week, now)).toBe('Since Monday 7 Dec.')
    // The year only when it is not this one.
    expect(periodText(week, new Date('2027-01-02T12:00:00Z'))).toBe('Since Monday, 7 Dec 2026.')
    expect(monthText('2026-10', '2026-12-18')).toBe('October')

    phone = 'en-US'
    expect(dayHeading('2026-12-16', 'Europe/Oslo', now)).toBe('Wednesday, December 16')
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
