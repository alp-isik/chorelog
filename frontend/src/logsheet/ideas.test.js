// The ideas of the app against the kinds of the API: the same keys, and every idea sorts
// to its own kind, also when a person types it on the first screen.

import { describe, expect, it } from 'vitest'
import * as api from '../../../backend/data/dinnerKinds'
import { ideasForChore, isDinner, KIND_IDEAS } from './ideas'

describe('the ideas under a kind of dinner', () => {
  it('are for kinds that the API has', () => {
    const keys = api.DINNER_KINDS.map((kind) => kind.key)

    expect(keys).toEqual(expect.arrayContaining(Object.keys(KIND_IDEAS)))
  })

  it.each(Object.entries(KIND_IDEAS))('%s: each one goes to it', (key, ideas) => {
    expect(ideas.map(api.kindKeyOf)).toEqual(ideas.map(() => key))
  })
})

it('finds a dinner by the same words as the API', () => {
  const names = ['Make dinner', 'Lage middag', 'Middagslur', 'Make lunch', 'Dinner, Sunday']

  expect(names.map(isDinner)).toEqual(names.map(api.isDinner))
  expect(names.filter(isDinner)).toEqual(['Make dinner', 'Lage middag', 'Dinner, Sunday'])
})

it('has ideas for a gym, a breakfast and a lunch, and for no other chore', () => {
  expect(ideasForChore('Gym time')).toContain('Legs')
  expect(ideasForChore('Lage frokost')).toContain('Porridge')
  expect(ideasForChore('Make LUNCH')).toContain('Leftovers')
  expect(ideasForChore('Clean the bathroom')).toEqual([])
})
