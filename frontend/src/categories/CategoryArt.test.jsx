import { render } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { CategoryArt } from './CategoryArt'

function renderArt(name, picture) {
  const { container } = render(<CategoryArt name={name} picture={picture} />)
  const box = container.firstChild
  return {
    box,
    hasPaws: box.querySelector('.category-paws') !== null,
    picture: box.querySelector('img')?.getAttribute('src') ?? null,
  }
}

describe('CategoryArt', () => {
  test.each(['Cats', 'cats', 'Dog walks', 'Pets', 'Feed the pet'])(
    'shows the paw prints for the pet category "%s"',
    (name) => {
      expect(renderArt(name).hasPaws).toBe(true)
    },
  )

  test.each(['Kitchen', 'Home', 'Other', 'Catering', 'Carpets', 'Fish tank'])(
    'shows no paw prints for "%s"',
    (name) => {
      expect(renderArt(name).hasPaws).toBe(false)
    },
  )

  test('shows the painted picture of a category, with the paws for Cats', () => {
    const cats = renderArt('Cats')
    expect(cats.picture).toMatch(/categories\/cats.*\.webp/)

    const kitchen = renderArt('Kitchen')
    expect(kitchen.picture).toMatch(/categories\/kitchen.*\.webp/)
    expect(kitchen.hasPaws).toBe(false)
  })

  test('shows the picture an admin picked in place of the one by the name', () => {
    expect(renderArt('Kitchen', 'pantry').picture).toMatch(/categories\/pantry.*\.webp/)
    expect(renderArt('Kitchen', null).picture).toMatch(/categories\/kitchen.*\.webp/)
  })

  test('shows the dog picture and the paw prints for "Dog walks"', () => {
    const { hasPaws, picture } = renderArt('Dog walks')

    expect(hasPaws).toBe(true)
    expect(picture).toMatch(/categories\/dog.*\.webp/)
  })

  test('keeps an empty box, hidden from screen readers, for a category with no known word', () => {
    const { box, hasPaws, picture } = renderArt('Rocket science')

    expect(box).toHaveClass('category-art')
    expect(box).toHaveAttribute('aria-hidden', 'true')
    expect(box).toBeEmptyDOMElement()
    expect(hasPaws).toBe(false)
    expect(picture).toBeNull()
  })
})
