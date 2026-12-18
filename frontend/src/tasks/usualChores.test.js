// "Your usual", with hand-worked examples.

import { describe, expect, it } from 'vitest'
import { keepPlaces, usualChores } from './usualChores'

function logAt(completedAt, task, quantity = 1) {
  return { completedAt, task, quantity }
}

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
