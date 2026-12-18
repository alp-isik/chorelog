// The streak, with hand-worked examples in Oslo time.

import { describe, expect, it } from 'vitest'
import { lastSevenDays, streakDays } from './streak'

const OSLO = 'Europe/Oslo'

function logAt(completedAt) {
  return { completedAt }
}

describe('streakDays', () => {
  // Tuesday 8 December 2026, 10:00 in Oslo.
  const now = new Date('2026-12-08T09:00:00Z')

  it('counts days in a row up to today', () => {
    const logs = [
      logAt('2026-12-08T08:00:00Z'),
      logAt('2026-12-07T18:00:00Z'),
      logAt('2026-12-07T19:00:00Z'),
      logAt('2026-12-06T12:00:00Z'),
      logAt('2026-12-04T12:00:00Z'),
    ]
    expect(streakDays(logs, OSLO, now)).toBe(3)
  })

  it('keeps the streak from yesterday when today has no log yet', () => {
    const logs = [logAt('2026-12-07T12:00:00Z'), logAt('2026-12-06T12:00:00Z')]
    expect(streakDays(logs, OSLO, now)).toBe(2)
  })

  it('is 0 when the last log is two days ago', () => {
    expect(streakDays([logAt('2026-12-06T12:00:00Z')], OSLO, now)).toBe(0)
  })

  it("counts a log by the household's day, not UTC", () => {
    // 23:30 UTC on 7 Dec is 00:30 on 8 Dec in Oslo.
    expect(streakDays([logAt('2026-12-07T23:30:00Z')], OSLO, now)).toBe(1)
  })

  it('goes back over a clock change', () => {
    // Oslo moved its clocks on Sunday 29 March 2026 (a 23-hour day).
    const afterChange = new Date('2026-03-30T08:00:00Z')
    const logs = [
      logAt('2026-03-30T07:00:00Z'),
      logAt('2026-03-29T10:00:00Z'),
      logAt('2026-03-28T10:00:00Z'),
    ]
    expect(streakDays(logs, OSLO, afterChange)).toBe(3)
  })
})

describe('lastSevenDays', () => {
  it('lists the last 7 days, oldest first, with the days that have a log', () => {
    const now = new Date('2026-12-08T09:00:00Z')
    const days = lastSevenDays(
      [logAt('2026-12-08T08:00:00Z'), logAt('2026-12-05T12:00:00Z')],
      OSLO,
      now,
    )

    expect(days.map((day) => day.key)).toEqual([
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
      '2026-12-08',
    ])
    expect(days.filter((day) => day.logged).map((day) => day.key)).toEqual([
      '2026-12-05',
      '2026-12-08',
    ])
  })
})
