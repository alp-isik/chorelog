// Where a new chore starts, from the rooms that show on the page.

import { describe, expect, it } from 'vitest'
import { houseWithFloors } from '../test/homes'
import { choiceKey, placeOfRooms, whereChoices } from './chorePlaces'

const hobby = { id: 8, name: 'Hobby room', kind: null, floorId: 2, inWholeHome: true }
const home = { ...houseWithFloors, rooms: [...houseWithFloors.rooms, hobby] }
const [kitchen, , , bathroom] = home.rooms

describe('placeOfRooms', () => {
  it.each([
    ['one bathroom of two', [bathroom], 'kind bathroom'],
    ['a room of your own', [hobby], 'room 8'],
    ['a floor', [kitchen, bathroom], 'home'],
    ['no rooms', null, 'other'],
  ])('%s', (_, rooms, key) => {
    const values = { ...placeOfRooms(rooms), categoryId: '', newCategory: null }
    expect(choiceKey(values, home)).toBe(key)
  })
})

it('says "Any bedroom" in a home with one bedroom and a kids\' room, as the chore is for both', () => {
  const kids = { ...hobby, id: 9, name: "Kids' room", kind: 'kids-room' }
  const withKids = { ...home, rooms: [...home.rooms, kids] }
  const bedroom = home.rooms.find(({ kind }) => kind === 'bedroom')
  const values = {
    ...placeOfRooms([bedroom]),
    categoryId: '',
    newCategory: null,
    oldCategoryId: '',
  }
  const choices = whereChoices(values, [], withKids).rooms.map(({ choice }) => choice)
  expect(choices).toContain('Any bedroom')
  expect(choices).toContain('Only the upstairs bedroom')
  expect(choices).toContain("Kids' room")
})
