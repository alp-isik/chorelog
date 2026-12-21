import { describe, expect, test } from 'vitest'
import { GENERAL_PICTURES, categoryPictures, pictureOf, pictureOfWord } from './categoryPictures'

describe('pictureOfWord', () => {
  test.each([
    ['Kitchen', 'categories/kitchen'],
    ['Dishes', 'categories/kitchen'],
    ['COOKING', 'categories/kitchen'],
    ['Garden shed', 'categories/outdoors'],
    ['Plants', 'categories/outdoors'],
    ['Yards', 'categories/outdoors'],
    ['Dog walks', 'categories/cats'],
    ['pets', 'categories/cats'],
    ['Groceries', 'categories/errands'],
    ['Shopping', 'categories/errands'],
    ['Wash clothes', 'categories/laundry'],
    ['Toilet and shower', 'categories/bathroom'],
    ['Bins', 'categories/trash'],
    ['Recycling', 'categories/trash'],
    ['Living room', 'categories/home'],
    ['House', 'categories/home'],
    ['Dusting', 'categories/cleaning'],
    ['Vacuum', 'categories/cleaning'],
    ['Fix stuff', 'categories/general/toolbox'],
    ['Homework', 'categories/general/books'],
    ['Moving boxes', 'categories/general/box'],
  ])('gives "%s" the picture %s', (name, picture) => {
    expect(pictureOfWord(name)).toBe(picture)
  })

  test.each(['Gym', 'Car', 'Bills', 'Catering', 'Binder', 'Shopkeeper'])(
    'finds no known word in "%s": only whole words count',
    (name) => {
      expect(pictureOfWord(name)).toBeNull()
    },
  )
})

describe('categoryPictures', () => {
  test('gives two categories with no known word in one household different pictures', () => {
    const pictures = categoryPictures([
      { id: 7, name: 'Gym' },
      { id: 3, name: 'Kitchen' },
      { id: 9, name: 'Car' },
    ])

    expect(pictures.get('kitchen')).toBe('categories/kitchen')
    expect(pictures.get('gym')).toBe(GENERAL_PICTURES[0])
    expect(pictures.get('car')).toBe(GENERAL_PICTURES[1])
  })

  test('hands out the general pictures in the order the categories were made', () => {
    const pictures = categoryPictures([
      { id: 12, name: 'Bills' },
      { id: 4, name: 'Car' },
    ])

    expect(pictures.get('car')).toBe(GENERAL_PICTURES[0])
    expect(pictures.get('bills')).toBe(GENERAL_PICTURES[1])
  })

  test('starts again from the first general picture after all 6 are taken', () => {
    const names = ['A1', 'B2', 'C3', 'D4', 'E5', 'F6', 'G7']
    const pictures = categoryPictures(names.map((name, i) => ({ id: i + 1, name })))

    expect(new Set(names.slice(0, 6).map((name) => pictures.get(name.toLowerCase()))).size).toBe(6)
    expect(pictures.get('g7')).toBe(GENERAL_PICTURES[0])
  })

  test('gives a category the picture of its word only when no other category has it yet', () => {
    const pictures = categoryPictures([
      { id: 1, name: 'Plants' },
      { id: 2, name: 'Garden shed' },
      { id: 3, name: 'Outdoors' },
      { id: 4, name: 'Dog walks' },
    ])

    expect(pictures.get('outdoors')).toBe('categories/outdoors')
    expect(pictures.get('dog walks')).toBe('categories/cats')
    expect(pictures.get('plants')).toBe('categories/general/plant')
    expect(pictures.get('garden shed')).toBe(GENERAL_PICTURES[0])
  })

  test('gives a word its picture before the categories with no word take the general ones', () => {
    const pictures = categoryPictures([
      { id: 1, name: 'Gym' },
      { id: 2, name: 'Outdoors' },
      { id: 3, name: 'Plants' },
    ])

    expect(pictures.get('plants')).toBe('categories/general/plant')
    expect(pictures.get('gym')).toBe(GENERAL_PICTURES[0])
  })

  test('gives "Other", the chores with no category, the basket, which the others take last', () => {
    const pictures = categoryPictures([{ id: 1, name: 'Gym' }])

    expect(pictureOf('Other', pictures)).toBe('categories/general/basket')
    expect(GENERAL_PICTURES.indexOf('categories/general/basket')).toBe(GENERAL_PICTURES.length - 1)
  })
})

describe('pictureOf', () => {
  test('finds a category by its name in any case', () => {
    const pictures = categoryPictures([{ id: 1, name: 'Gym' }])

    expect(pictureOf('GYM', pictures)).toBe(GENERAL_PICTURES[0])
  })

  test('gives only a ready-made heading a picture while the categories load', () => {
    expect(pictureOf('Kitchen', null)).toBe('categories/kitchen')
    expect(pictureOf('Your usual', null)).toBe('categories/your-usual')
    expect(pictureOf('Garden shed', null)).toBeNull()
    expect(pictureOf('Gym', null)).toBeNull()
  })

  test('gives "Your usual" its calendar and a heading that is no category the basket', () => {
    const pictures = categoryPictures([{ id: 1, name: 'Gym' }])

    expect(pictureOf('Your usual', pictures)).toBe('categories/your-usual')
    expect(pictureOf('All chores', pictures)).toBe('categories/general/basket')
  })
})
