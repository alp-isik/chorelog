// Which rooms a search on Chores finds.

import { describe, expect, it } from 'vitest'
import { flatHome, houseWithFloors } from '../test/homes'
import { findChores, findPlaces, isPlaceName } from './findPlaces'

const guestToilet = { id: 8, name: 'Guest toilet', kind: 'bathroom', floorId: 1, inWholeHome: true }
const home = { ...houseWithFloors, rooms: [...houseWithFloors.rooms, guestToilet] }

describe('a search for a room or a floor', () => {
  it.each([
    ['bedroom', ['Upstairs bedroom']],
    [' LIVING room ', ['Downstairs living room']],
    ['upstairs', ['Upstairs bedroom', 'Upstairs office', 'Upstairs bathroom']],
    ['upstairs bathroom', ['Upstairs bathroom']],
    ['bathroom', ['Downstairs bathroom', 'Upstairs bathroom', 'Guest toilet']],
    ['guest', ['Guest toilet']],
    ['the bathroom upstairs', ['Upstairs bathroom']],
    ['dishes', []],
    ['  ', []],
  ])('"%s"', (search, names) => {
    expect(findPlaces(search, home).map(({ name }) => name)).toEqual(names)
  })

  it('says no floor in a home with one', () => {
    expect(findPlaces('bathroom', flatHome)).toEqual([{ id: 'room-2', name: 'Bathroom' }])
  })
})

it('knows the whole name of a room or a floor, not a part of it', () => {
  for (const name of ['bedroom', ' Upstairs', 'upstairs bathroom', 'guest toilet']) {
    expect(isPlaceName(name, home)).toBe(true)
  }
  for (const name of ['bed', 'Bedroom window', '']) {
    expect(isPlaceName(name, home)).toBe(false)
  }
})

const isFoundChore = (chore, search) => findChores([chore], search, home).found.length > 0

it('finds a chore of the guest toilet by its room and by "bathroom"', () => {
  const paper = { name: 'Refill paper', options: [], roomScope: 'room', roomId: 8 }
  expect(isFoundChore(paper, 'guest toilet')).toBe(true)
  expect(isFoundChore(paper, 'bathroom')).toBe(true)
  expect(isFoundChore(paper, 'kitchen')).toBe(false)
})

describe('a search for an animal', () => {
  const found = (name, search) => isFoundChore({ name, options: [] }, search)

  it.each(['dog', 'Dogs', ' cat ', 'feed the dog', 'rabbit'])(
    '"%s" finds "Feed the pet"',
    (search) => {
      expect(found('Feed the pet', search)).toBe(true)
    },
  )

  it('finds only its own chores, and no word with "pet" in it', () => {
    expect(found('Walk the dog', 'cat')).toBe(false)
    expect(found('Water the petunias', 'dog')).toBe(false)
    expect(found('Clean the carpet', 'dog')).toBe(false)
  })
})
