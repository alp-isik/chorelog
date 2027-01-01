import { afterEach, describe, expect, it, vi } from 'vitest'
import { checkDetails, detailsBody, detailsOfLog } from './logInput'

const OSLO = 'Europe/Oslo'
const dishes = { requiresComment: false }

function details(changes) {
  return { quantity: 1, note: '', when: 'today', day: '', ...changes }
}

afterEach(() => vi.useRealTimers())

describe('the day of a log', () => {
  it('sends no time for today, so the API takes the time of now', () => {
    expect(detailsBody(details(), OSLO)).toEqual({ quantity: 1 })
  })

  it('keeps the day that was picked before midnight', () => {
    // "Yesterday" was tapped at 23:59 on the 18th in Oslo. Now it is the 19th.
    vi.useFakeTimers({ now: new Date('2026-12-18T23:01:00Z') })
    const picked = details({ when: 'yesterday', day: '2026-12-17' })

    expect(checkDetails(dishes, picked, OSLO)).toBeNull()
    expect(detailsBody(picked, OSLO).completedAt).toBe('2026-12-17T11:00:00.000Z')
  })

  it('keeps the time of a removed log on its own day, and has none on another day', () => {
    // 18:00 in Oslo. The logs were at 16:32 that day, and at 16:32 the day before.
    vi.useFakeTimers({ now: new Date('2026-12-18T17:00:00Z') })
    const ofToday = detailsOfLog({ quantity: 1, completedAt: '2026-12-18T15:32:00.000Z' }, OSLO)
    const ofYesterday = detailsOfLog({ quantity: 1, completedAt: '2026-12-17T15:32:00.000Z' }, OSLO)
    const timeOf = (one) => detailsBody(one, OSLO).completedAt

    expect(timeOf(ofToday)).toBe('2026-12-18T15:32:00.000Z')
    expect(timeOf(ofYesterday)).toBe('2026-12-17T15:32:00.000Z')
    expect(timeOf({ ...ofToday, when: 'yesterday', day: '2026-12-17' })).toBe(
      '2026-12-17T11:00:00.000Z',
    )
    expect(timeOf({ ...ofYesterday, when: 'today', day: '' })).toBeUndefined()
  })

  it('can be at most 30 days back, like in the API', () => {
    // 1 March in Oslo, 28 February in UTC.
    vi.useFakeTimers({ now: new Date('2027-02-28T23:30:00Z') })
    const tooOld = { field: 'day', text: 'You can log a chore at most 30 days back.' }

    expect(checkDetails(dishes, details({ when: 'pick', day: '2027-01-30' }), OSLO)).toBeNull()
    expect(checkDetails(dishes, details({ when: 'pick', day: '2027-01-29' }), OSLO)).toEqual(tooOld)
    expect(checkDetails(dishes, details({ when: 'pick', day: '2027-01-29' }), 'UTC')).toBeNull()
    // A year typed with 2 digits.
    expect(checkDetails(dishes, details({ when: 'pick', day: '0026-02-20' }), OSLO)).toEqual(tooOld)
  })

  it("uses the household's day: the 19th has started in Oslo, not in UTC", () => {
    vi.useFakeTimers({ now: new Date('2026-12-18T23:01:00Z') })
    const picked = details({ when: 'pick', day: '2026-12-19' })

    // Noon of today would be in the future: today is sent as now.
    expect(checkDetails(dishes, picked, OSLO)).toBeNull()
    expect(detailsBody(picked, OSLO)).toEqual({ quantity: 1 })
    expect(checkDetails(dishes, picked, 'UTC')).toEqual({
      field: 'day',
      text: 'Pick a day that is not in the future.',
    })
  })
})
