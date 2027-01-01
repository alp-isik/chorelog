import { describe, expect, it } from 'vitest'
import {
  MAX_QUANTITY as API_MAX_QUANTITY,
  PRIORITY_MULTIPLIERS as API_MULTIPLIERS,
  logPoints,
} from '../../../backend/utils/logPoints'
import { MAX_QUANTITY } from '../logsheet/logInput'
import { PRIORITY_MULTIPLIERS, pointsFor, pointsSum, priorityText } from './chorePoints'

describe('the sum of a log', () => {
  const chore = { basePoints: 3, priority: 'medium' }

  it.each([
    ['of the chore', { task: chore, option: null, quantity: 1, pointsEarned: 6 }, '+6 pts'],
    [
      'of the pick',
      { task: chore, option: { points: 5 }, quantity: 1, pointsEarned: 10 },
      '+10 pts',
    ],
    [
      'with an amount',
      { task: chore, option: null, quantity: 2, pointsEarned: 12 },
      '2 × 6 pts = +12 pts',
    ],
    [
      'for 1 point',
      { task: { basePoints: 1, priority: 'low' }, option: null, quantity: 1, pointsEarned: 1 },
      '+1 pt',
    ],
    [
      'in seven rooms',
      {
        task: { basePoints: 4, roomPoints: 1, priority: 'low' },
        option: null,
        quantity: 1,
        rooms: [1, 2, 3, 4, 5, 6, 7].map((id) => ({ id })),
        basePoints: 1,
        pointsEarned: 7,
      },
      '7 rooms × 1 pt = +7 pts',
    ],
    [
      'in one room',
      { task: chore, option: null, quantity: 1, rooms: [{ id: 1 }], pointsEarned: 6 },
      '+6 pts',
    ],
    [
      'in two rooms, twice',
      {
        task: chore,
        option: null,
        quantity: 2,
        rooms: [{ id: 1 }, { id: 2 }],
        pointsEarned: 24,
      },
      '2 × 2 rooms × 6 pts = +24 pts',
    ],
    [
      'of an old log without rooms',
      {
        task: { ...chore, roomPoints: 1 },
        option: null,
        quantity: 1,
        rooms: [],
        pointsEarned: 6,
      },
      '+6 pts',
    ],
  ])('%s', (_, log, words) => {
    expect(pointsSum(log).replaceAll('\u00a0', ' ')).toBe(words)
  })

  it('is not there for a log that is only counted', () => {
    const gym = { basePoints: 0, priority: 'high' }
    expect(pointsSum({ task: gym, option: null, quantity: 1, pointsEarned: 0 })).toBeNull()
  })
})

describe('what the priority does to the points, in words', () => {
  const logOf = (priority, basePoints, pointsEarned = 1) => ({
    task: { priority },
    basePoints,
    pointsEarned,
  })

  it.each([
    ['low', null],
    ['medium', 'Medium priority doubles the points, from 2 to 4.'],
    ['high', 'High priority triples the points, from 2 to 6.'],
  ])('for %s', (priority, words) => {
    expect(priorityText([logOf(priority, 2), logOf(priority, 2)])).toBe(words)
  })

  it('without numbers when the names on the list give different points', () => {
    const logs = [logOf('medium', 2), logOf('medium', 5)]
    expect(priorityText(logs)).toBe('Medium priority doubles the points.')
  })

  it('says nothing for a chore that is only counted, or without logs', () => {
    expect(priorityText([logOf('high', 0, 0)])).toBeNull()
    expect(priorityText([])).toBeNull()
  })
})

describe('the points the app shows before a log', () => {
  it('are points x priority x amount: the points of the pick, or of the chore without one', () => {
    const chore = { basePoints: 4, priority: 'high' }
    expect(pointsFor(chore, null)).toBe(12)
    expect(pointsFor(chore, null, 2)).toBe(24)
    expect(pointsFor(chore, { points: 5 }, 2)).toBe(30)
    expect(pointsFor(chore, { points: 0 }, 2)).toBe(0)
  })

  it('are the points of one room for each room', () => {
    const vacuum = { basePoints: 4, roomPoints: 1, priority: 'medium' }
    expect(pointsFor(vacuum, null, 1, 7)).toBe(14)
    expect(pointsFor(vacuum, null, 2, 3)).toBe(12)
    expect(pointsFor(vacuum, null)).toBe(8)
    expect(pointsFor({ ...vacuum, roomPoints: null }, null, 1, 2)).toBe(16)
  })

  it('are the points the API gives, for every priority and amount, with rooms and without', () => {
    expect(PRIORITY_MULTIPLIERS).toEqual(API_MULTIPLIERS)
    for (const priority of Object.keys(API_MULTIPLIERS)) {
      for (let quantity = 1; quantity <= API_MAX_QUANTITY; quantity += 1) {
        for (const roomCount of [0, 1, 2, 7]) {
          const points = pointsFor({ basePoints: 4, priority }, null, quantity, roomCount)
          expect(points).toBe(logPoints(4, priority, quantity, roomCount))
        }
      }
    }
  })

  it('stop at the same amount as the API', () => {
    expect(MAX_QUANTITY).toBe(API_MAX_QUANTITY)
  })
})
