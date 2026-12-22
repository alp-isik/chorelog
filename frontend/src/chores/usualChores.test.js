// "Your usual", with hand-worked examples.

import { describe, expect, it } from 'vitest'
import { keepPlaces, usualChores, usualForPerson } from './usualChores'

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

describe('usualForPerson', () => {
  const [ME, MIA] = [1, 2]
  const ALL = [1, 2, 3, 4, 5]
  // logs: how often each person logged each chore, like { [ME]: { 3: 2 } }.
  function logsOf(times) {
    return Object.entries(times).flatMap(([userId, chores]) =>
      Object.entries(chores).flatMap(([id, count]) =>
        Array.from({ length: count }, () => ({
          ...logAt(new Date().toISOString(), { id: Number(id), name: `Chore ${id}` }),
          user: { id: Number(userId) },
        })),
      ),
    )
  }

  it('has what the household does most, until a person has logs of their own', () => {
    const logs = logsOf({ [MIA]: { 1: 1, 2: 4, 3: 2 } })

    expect(usualForPerson(logs, ALL, ME, [])).toEqual({ ids: [2, 3, 1], isYours: false })
    expect(usualForPerson(logs, [1, 3], ME, [])).toEqual({ ids: [3, 1], isYours: false })
    expect(usualForPerson([], ALL, ME, [])).toEqual({ ids: [], isYours: false })
  })

  it('has your own first, and only yours from 3 on', () => {
    const two = { [MIA]: { 1: 9, 2: 5 }, [ME]: { 4: 2, 5: 3, 1: 1 } }
    expect(usualForPerson(logsOf(two), ALL, ME, [])).toEqual({ ids: [5, 4, 1, 2], isYours: false })

    const three = { [MIA]: { 1: 9, 2: 5 }, [ME]: { 4: 2, 5: 3, 1: 2 } }
    expect(usualForPerson(logsOf(three), ALL, ME, [])).toEqual({ ids: [5, 1, 4], isYours: true })
  })

  it('keeps the places of the last visit, also when a chore becomes your own', () => {
    const logs = logsOf({ [MIA]: { 1: 3, 2: 4, 3: 5 } })
    expect(usualForPerson(logs, ALL, ME, [1, 2, 3]).ids).toEqual([1, 2, 3])

    const mine = logsOf({ [MIA]: { 1: 3, 2: 4, 3: 5 }, [ME]: { 1: 2, 2: 2, 3: 2 } })
    expect(usualForPerson(mine, ALL, ME, [3, 1, 2])).toEqual({ ids: [3, 1, 2], isYours: true })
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
