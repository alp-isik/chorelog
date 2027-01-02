import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import sizes from '../assets/sizes.json'
import { CATEGORY_PICTURES } from '../../../backend/data/categoryPictures'
import { CATEGORY_LIBRARY, entryFor } from './categoryLibrary'

function pictureFor(name, picked) {
  return entryFor(name, picked)?.picture ?? null
}

describe('the picture of a category', () => {
  test.each([
    ['Kitchen', 'kitchen'],
    ['KITCHEN', 'kitchen'],
    ['Dishes', 'dishes'],
    ['Car', 'car'],
    ['Car wash', 'car'],
    ['Gym', 'gym'],
    ['Bills', 'paperwork'],
    ['Garden shed', 'garden'],
    ['Dog walks', 'dog'],
    ['Plants', 'plants'],
    ['Kids', 'kids'],
    ["Kids' room", 'kids'],
    ['Laundry room', 'laundry'],
    ['Recycling', 'recycling'],
    ['Fish tank', 'fish'],
    ['Cat food', 'cats'],
    ['Lunch box', 'lunch-box'],
    ['Lunch', 'cooking'],
    ['Puppies', 'dog'],
    ['Boxes and parcels', 'mail'],
    ['Your usual', 'your-usual'],
    ['Other', 'other'],
    // Rooms, also with a name in front.
    ['Office', 'office'],
    ["Nora's office", 'office'],
    ['Home office', 'office'],
    ['Study', 'office'],
    ['Living room', 'living-room'],
    ['Lounge', 'living-room'],
    ['TV room', 'living-room'],
    ['Dining room', 'dining-room'],
    ['Garage', 'garage'],
    ['Garage 2', 'garage'],
    ['Car garage', 'garage'],
    ['Carport', 'garage'],
    ['Front porch', 'porch'],
    ['Terrace', 'porch'],
    ['Patio', 'porch'],
    ['Veranda', 'porch'],
    ['Deck', 'porch'],
    ['Storage', 'storage'],
    ['Basement', 'storage'],
    ['Attic', 'storage'],
    ['Cellar', 'storage'],
    ['Loft', 'storage'],
    // A word of a room takes no name from an older picture.
    ['Post office', 'mail'],
    ['Homework', 'homework'],
    ['Dinner', 'cooking'],
    ['Bike storage', 'bike'],
    ['Porch plants', 'plants'],
    ['Pool deck', 'pool'],
    ['Balcony', 'outdoors'],
    ['Home', 'home'],
  ])('gives "%s" the picture %s', (name, picture) => {
    expect(pictureFor(name)).toBe(`categories/${picture}`)
  })

  test.each(['Rocket science', 'Catering', 'Carpets', 'Binder', 'Shopkeeper', 'Bedlam', 'Decking'])(
    'gives no picture to "%s": only whole words count',
    (name) => {
      expect(pictureFor(name)).toBeNull()
    },
  )

  test('gives two categories that both match a picture the same one', () => {
    expect(pictureFor('Dog walks')).toBe(pictureFor('Feed the dogs'))
  })
})

describe('a picked picture', () => {
  test('goes before the one by the name, and gives one to a name with no known word', () => {
    expect(pictureFor('Kitchen', 'dog')).toBe('categories/dog')
    expect(pictureFor('Rocket science', 'tech')).toBe('categories/tech')
  })

  test('falls back to the name when the library does not have it any more', () => {
    expect(pictureFor('Kitchen', 'dragon')).toBe('categories/kitchen')
    expect(pictureFor('Rocket science', 'dragon')).toBeNull()
  })
})

describe('CATEGORY_LIBRARY', () => {
  test('has the same pictures as the API takes', () => {
    expect(CATEGORY_LIBRARY.map(({ name }) => name)).toEqual(CATEGORY_PICTURES)
  })

  test('has a painted picture, a label and words for every entry, and no picture twice', () => {
    const files = Object.keys(import.meta.glob('../assets/categories/*.webp'))
    for (const { picture, label, words } of CATEGORY_LIBRARY) {
      expect(files).toContain(`../assets/${picture}.webp`)
      expect(sizes[picture]).toBeDefined()
      expect(label).not.toBe('')
      expect(words.length).toBeGreaterThan(0)
    }
    const pictures = CATEGORY_LIBRARY.map(({ picture }) => picture)
    expect(new Set(pictures).size).toBe(pictures.length)
  })

  test('has a room color for every entry but "Your usual", by day and at night', () => {
    const css = readFileSync('src/styles/colors-and-sizes.css', 'utf8')
    for (const { name, tint } of CATEGORY_LIBRARY) {
      if (name === 'your-usual') expect(tint).toBeUndefined()
      else expect(css.match(new RegExp(`--room-${tint}: #`, 'g'))).toHaveLength(2)
    }
  })
})
