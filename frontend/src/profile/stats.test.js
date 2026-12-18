// The profile numbers, with hand-worked examples in Oslo time.

import { describe, expect, it } from 'vitest'
import { keepPlaces, lastSevenDays, placeText, streakDays, timesDone, usualChores } from './stats'

const OSLO = 'Europe/Oslo'

function logAt(completedAt, task = { id: 1, name: 'Dishes' }, quantity = 1) {
  return { completedAt, task, quantity }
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

describe('timesDone', () => {
  it('adds up the amounts: a log with an amount of 3 counts as 3', () => {
    const logs = [
      logAt('2026-12-08T08:00:00Z', undefined, 3),
      logAt('2026-12-07T08:00:00Z', undefined, 1),
      logAt('2026-12-06T08:00:00Z', undefined, 2),
    ]
    expect(timesDone(logs)).toBe(6)
    expect(timesDone([])).toBe(0)
  })
})

describe('usualChores', () => {
  it('lists the chores logged twice or more in 30 days, most first, a tie by name', () => {
    const dishes = { id: 1, name: 'Dishes' }
    const bins = { id: 2, name: 'Bins' }
    const laundry = { id: 3, name: 'Laundry' }
    const cooking = { id: 4, name: 'Cooking' }
    const logs = [dishes, laundry, dishes, cooking, laundry, dishes, bins, cooking].map((task) =>
      logAt('2026-12-08T08:00:00Z', task),
    )
    // Bins twice, but once 31 days before 9 December: too long ago.
    logs.push(logAt('2026-11-08T08:00:00Z', bins))

    expect(usualChores(logs, new Date('2026-12-09T12:00:00Z'))).toEqual([
      { id: 1, name: 'Dishes', times: 3 },
      { id: 4, name: 'Cooking', times: 2 },
      { id: 3, name: 'Laundry', times: 2 },
    ])
  })

  it('counts an amount of 3 as 3, but one log is not usual yet', () => {
    const dishes = { id: 1, name: 'Dishes' }
    const bins = { id: 2, name: 'Bins' }
    const windows = { id: 3, name: 'Windows' }
    const at = '2026-12-08T08:00:00Z'
    const logs = [
      logAt(at, dishes),
      logAt(at, dishes),
      logAt(at, dishes),
      logAt(at, bins, 3),
      logAt(at, bins, 2),
      logAt(at, windows, 10),
    ]

    expect(usualChores(logs, new Date('2026-12-09T12:00:00Z'))).toEqual([
      { id: 2, name: 'Bins', times: 5 },
      { id: 1, name: 'Dishes', times: 3 },
    ])
  })
})

describe('keepPlaces', () => {
  const chores = (times) => Object.entries(times).map(([id, count]) => ({ id, times: count }))
  const order = (times, lastIds) => keepPlaces(chores(times), lastIds).map(({ id }) => id)

  it('keeps the last order while no chore is 3 times ahead', () => {
    expect(order({ b: 7, a: 5 }, ['a', 'b'])).toEqual(['a', 'b'])
    expect(order({ b: 8, a: 5 }, ['a', 'b'])).toEqual(['b', 'a'])
  })

  it('puts a new chore last, or above the ones it is clearly ahead of', () => {
    expect(order({ a: 5, n: 4, b: 3 }, ['a', 'b'])).toEqual(['a', 'b', 'n'])
    expect(order({ a: 9, n: 6, b: 3 }, ['a', 'b'])).toEqual(['a', 'n', 'b'])
  })

  it('leaves out a chore that is not usual any more, and starts with most first', () => {
    expect(order({ b: 3, c: 2 }, ['a', 'b', 'c'])).toEqual(['b', 'c'])
    expect(order({ b: 3, c: 2 }, [])).toEqual(['b', 'c'])
  })
})

describe('placeText', () => {
  const members = [
    { id: 2, points: 30 },
    { id: 3, points: 20 },
    { id: 1, points: 20 },
    { id: 4, points: 0 },
  ]

  it('gives the place, shared on a tie', () => {
    expect(placeText(members, 2)).toBe('1st of 4')
    expect(placeText(members, 1)).toBe('2nd of 4')
    expect(placeText(members, 3)).toBe('2nd of 4')
  })

  it('gives no place to someone with 0 points', () => {
    expect(placeText(members, 4)).toBeNull()
    expect(placeText([{ id: 1, points: 0 }], 1)).toBeNull()
  })
})
