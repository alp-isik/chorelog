import { afterEach, describe, expect, it, vi } from 'vitest'
import { checkDetails, detailsBody } from './logInput'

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
