import { describe, expect, it } from 'vitest'
import {
  MAX_QUANTITY as API_MAX_QUANTITY,
  PRIORITY_MULTIPLIERS as API_MULTIPLIERS,
  logPoints,
} from '../../../backend/utils/logPoints'
import { MAX_QUANTITY } from '../logsheet/logInput'
import { PRIORITY_MULTIPLIERS, pointsFor } from './chorePoints'

describe('the points the app shows before a log', () => {
  it('are points x priority x amount: the points of the pick, or of the chore without one', () => {
    const chore = { basePoints: 4, priority: 'high' }
    expect(pointsFor(chore, null)).toBe(12)
    expect(pointsFor(chore, null, 2)).toBe(24)
    expect(pointsFor(chore, { points: 5 }, 2)).toBe(30)
    expect(pointsFor(chore, { points: 0 }, 2)).toBe(0)
  })

  it('are the points the API gives, for every priority and amount', () => {
    expect(PRIORITY_MULTIPLIERS).toEqual(API_MULTIPLIERS)
    for (const priority of Object.keys(API_MULTIPLIERS)) {
      for (let quantity = 1; quantity <= API_MAX_QUANTITY; quantity += 1) {
        const points = pointsFor({ basePoints: 4, priority }, null, quantity)
        expect(points).toBe(logPoints(4, priority, quantity))
      }
    }
  })

  it('stop at the same amount as the API', () => {
    expect(MAX_QUANTITY).toBe(API_MAX_QUANTITY)
  })
})
