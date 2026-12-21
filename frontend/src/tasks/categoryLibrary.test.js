import { describe, expect, test } from 'vitest'
import sizes from '../assets/sizes.json'
import { CATEGORY_LIBRARY, pictureFor } from './categoryLibrary'

describe('pictureFor', () => {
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
  ])('gives "%s" the picture %s', (name, picture) => {
    expect(pictureFor(name)).toBe(`categories/${picture}`)
  })

  test.each(['Rocket science', 'Catering', 'Carpets', 'Binder', 'Shopkeeper', 'Bedlam'])(
    'gives no picture to "%s": only whole words count',
    (name) => {
      expect(pictureFor(name)).toBeNull()
    },
  )

  test('gives two categories that both match a picture the same one', () => {
    expect(pictureFor('Dog walks')).toBe(pictureFor('Feed the dogs'))
  })
})

describe('CATEGORY_LIBRARY', () => {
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
})
