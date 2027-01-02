import { describe, expect, it } from 'vitest'
import { hasDot, joinedAt, yearLabels } from './chartShape'
import { daysOf, rangeText, periodTitle } from './chartPeriod'

describe('the dot of a day off', () => {
  const person = { times: [0, 0, 2, 0], daysOff: [4, 3, 7, 0] }
  it.each([
    ['most of a week was off', 0, 7, true],
    ['less than half of it', 1, 7, false],
    ['a week off with a log', 2, 7, false],
    ['a week that is still to come', 3, 0, false],
  ])('%s', (_, index, days, shows) => {
    expect(hasDot(person, { days }, index)).toBe(shows)
  })
})

it('has the word "joined" only where it has room', () => {
  const year = { from: '2026-01-01', to: '2026-12-31' }
  expect(joinedAt({ joinedOn: '2026-07-02' }, year)).toBeCloseTo(49.9, 1)
  expect(joinedAt({ joinedOn: '2026-01-20' }, year)).toBeNull()
  expect(joinedAt({ joinedOn: '2025-07-02' }, year)).toBeNull()
})

it('leaves out the years of all time that have no room', () => {
  const buckets = ['2024-12-01', '2025-01-01', '2025-02-01', '2026-01-01'].map((from) => ({ from }))
  const labels = yearLabels(buckets, [5, 15, 25, 95])
  expect(labels.map(({ text }) => text)).toEqual(['2026', '2025', '2024'])
  expect(yearLabels(buckets, [15, 20, 30, 95]).map(({ text }) => text)).toEqual(['2026', '2025'])
})

describe('the days', () => {
  it('starts a week on Monday, also over a new year', () => {
    expect(daysOf('week', '2027-01-03')).toEqual({ from: '2026-12-28', to: '2027-01-03' })
    expect(daysOf('month', '2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
  })

  it('names them in short, with the year when it is another one', () => {
    const week = { from: '2025-07-07', to: '2025-07-13' }
    expect(rangeText(week, '2026-12-23')).toMatch(/^(7 to 13 Jul 2025|Jul 7 to 13, 2025)$/)
    expect(periodTitle({ kind: 'year', from: '2025-01-01', isNow: false }, '2026-12-23')).toBe(
      '2025',
    )
  })
})
