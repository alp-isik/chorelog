// What the search finds in the ready-made chores of a new household, and what comes first.

import { describe, expect, it } from 'vitest'
import { petChoreList, PETS, STARTER_CHORES } from '../../../backend/data/choreLists'
import { searchItems, textOfChore } from './search'

const chores = [...STARTER_CHORES, ...petChoreList(PETS)].flatMap(
  ({ category, chores: inCategory }) =>
    inCategory.map(({ name }) => ({ name, category: category && { name: category }, options: [] })),
)

function namesFor(search, items = chores) {
  const { found, close } = searchItems(items, textOfChore, search)
  const names = (items) => items.map(({ name }) => name)
  return { found: names(found), close: names(close) }
}

describe('a chore that is there is found', () => {
  it.each([
    ['pay the bills', 'Bills and bookings'],
    ['pay bill', 'Bills and bookings'],
    ['clean toilet', 'Clean the toilet'],
    ['toilet clean', 'Clean the toilet'],
    ['cleaning the toilets', 'Clean the toilet'],
    ['clean the loo', 'Clean the toilet'],
    ['take out trash', 'Take out the trash'],
    ['take the trash out', 'Take out the trash'],
    ['take out the rubbish', 'Take out the trash'],
    ['garbage', 'Take out the trash'],
    ['hoover', 'Vacuum'],
    ['hoov', 'Vacuum'],
    ['vacuuming', 'Vacuum'],
    ['mopping the floor', 'Mop the floors'],
    ['wiping surfaces', 'Wipe the surfaces'],
    ['unload dishwasher', 'Empty the dishwasher'],
    ['do the dishes', 'Wash the dishes'],
    ['cook dinner', 'Make dinner'],
    ['fold clothes', 'Fold the laundry'],
    ['change bedding', 'Change the bed sheets'],
    ['buy groceries', 'Grocery shopping'],
    ['water plants', 'Water the plants'],
    ['repair something', 'Fix something'],
    ['feed my dog', 'Feed the pet'],
  ])('"%s" finds "%s" first', (search, name) => {
    expect(namesFor(search).found[0]).toBe(name)
  })

  it('finds each one by the start of its name, letter by letter', () => {
    for (const { name } of chores) {
      for (let end = 1; end <= name.length; end++) {
        expect(namesFor(name.slice(0, end)).found).toContain(name)
      }
    }
  })
})

describe('one that is not there shows what is close', () => {
  it.each([
    ['wash windows', 'Clean the windows'],
    ['water flowers', 'Water the plants'],
    ['clean cat litter', 'Clean the litter box'],
    ['take the dog out', 'Feed the pet'],
    ['mopping the attic', 'Mop the floors'],
    ['clean the oven door', 'Clean the oven'],
  ])('"%s" shows "%s" first', (search, name) => {
    const { found, close } = namesFor(search)
    expect(found).toEqual([])
    expect(close[0]).toBe(name)
    expect(close.length).toBeLessThanOrEqual(5)
  })

  it('shows nothing for a word that nothing has, or that says too little', () => {
    for (const search of ['sauna', 'clean car', 'the attic']) {
      expect(namesFor(search)).toEqual({ found: [], close: [] })
    }
  })
})

describe('one word finds what has it, and no more', () => {
  const holds = ({ name, category }, text) =>
    `${name}\n${category?.name ?? ''}`.toLowerCase().includes(text)

  it.each(['wal', 'bin', 'trash', 'wash', 'toilet', 'clean', 'laundry', 'ing', 'the', 'k'])(
    '"%s"',
    (search) => {
      const names = chores.filter((chore) => holds(chore, search)).map(({ name }) => name)
      expect(namesFor(search).found).toEqual(names)
    },
  )
})

it('finds all of an empty search, and a name on the list of a chore', () => {
  expect(namesFor(' ').found).toHaveLength(chores.length)
  const options = [{ label: 'Clean and sort the fridge', isActive: true }]
  const deep = { name: 'Kitchen deep clean', category: null, options }
  expect(namesFor('sort fridge', [deep]).found).toEqual([deep.name])
})
