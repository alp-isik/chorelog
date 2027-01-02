import { describe, expect, it } from 'vitest'
import { petChoreList, PETS, STARTER_CHORES } from '../../../backend/data/choreLists'
import { emptyChoreValues } from './choreInput'
import { IDEAS, ideasFor, ideasKey } from './newChoreIdeas'

const noRooms = { floors: [], rooms: [] }
const room = (id, name, kind = null) => ({ id, name, kind, floorId: null })
const homeOf = (...rooms) => ({ floors: [], rooms })
const inRoom = (id) => ({ ...emptyChoreValues, roomScope: 'room', roomId: id })
const inKind = (roomKind) => ({ ...emptyChoreValues, roomScope: 'kind', roomKind })
const namesOf = (ideas) => ideas.map(({ name }) => name)

describe('the ideas for a new chore', () => {
  it.each([
    ['Garden', 'garden'],
    ['Front porch', 'balcony'],
    ['Garden shed', 'storage'],
    ['Garage 2', 'garage'],
    ['Dining room', 'dining'],
    ['Stairs', 'hallway'],
    ['Music room', 'room'],
    // Only whole words: no cat in "Vacation room".
    ['Vacation room', 'room'],
  ])('a room of your own finds them by its name: %s', (name, key) => {
    expect(ideasKey(inRoom(1), [], homeOf(room(1, name)))).toBe(key)
  })

  it('a kind of room and a category have their own', () => {
    const categories = [
      { id: 4, name: 'Cats' },
      { id: 5, name: 'Band practice' },
    ]
    const keyOf = (values) => ideasKey({ ...emptyChoreValues, ...values }, categories, noRooms)

    expect(keyOf(inKind('laundry-room'))).toBe('laundry')
    expect(keyOf(inKind('basement'))).toBe('storage')
    expect(keyOf({ roomScope: 'home' })).toBe('home')
    expect(keyOf({ newCategory: 'Trash' })).toBe('trash')
    expect(keyOf({ categoryId: '4' })).toBe('pets')
    expect(keyOf({ categoryId: '5' })).toBe('other')
  })

  it('leaves out what the home has, in any case', () => {
    const home = homeOf(room(1, 'Kitchen', 'kitchen'))
    const names = namesOf(ideasFor(inKind('kitchen'), [], home, ['clean the STOVE']))

    expect(names).not.toContain('Clean the stove')
    expect(names).toContain('Clean the microwave')
  })

  it('under Other, each one knows its place, and rooms that the home has not have none', () => {
    const home = homeOf(room(1, 'Kitchen', 'kitchen'), room(2, 'Garden'))
    const ideas = ideasFor(emptyChoreValues, [{ id: 7, name: 'Trash' }], home, [])
    const placeOf = (name) => ideas.find((idea) => idea.name === name)?.place

    expect(placeOf('Change a light bulb')).toMatchObject({ roomScope: 'none', categoryId: '' })
    expect(placeOf('Clean the stove')).toMatchObject({ roomScope: 'kind', roomKind: 'kitchen' })
    expect(placeOf('Mow the lawn')).toMatchObject({ roomScope: 'room', roomId: 2 })
    expect(placeOf('Sort the recycling')).toMatchObject({ roomScope: 'none', categoryId: '7' })
    expect(placeOf('Iron the clothes')).toMatchObject({ newCategory: 'Laundry' })
    // No garage in this home, but it may have a car.
    expect(placeOf('Wash the car')).toMatchObject({ roomScope: 'none', categoryId: '' })
    expect(placeOf('Tidy the toys')).toBeUndefined()
    expect(new Set(namesOf(ideas)).size).toBe(ideas.length)
  })

  it('has none that is a common chore, or that is in its list twice', () => {
    const common = [...STARTER_CHORES, ...petChoreList(PETS)].flatMap(({ chores }) =>
      namesOf(chores),
    )

    for (const ideas of Object.values(IDEAS)) {
      const names = namesOf(ideas)
      expect(names.filter((name) => common.includes(name))).toEqual([])
      expect(new Set(names).size).toBe(names.length)
      expect(ideas.every(({ points }) => points >= 1 && points <= 7)).toBe(true)
    }
  })
})
