import { render } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { CategoryArt } from './ChoreArt'

function renderArt(name) {
  const { container } = render(<CategoryArt name={name} />)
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

  test.each(['Kitchen', 'Home', 'Other', 'Catering', 'Carpets'])(
    'shows no paw prints for "%s"',
    (name) => {
      expect(renderArt(name).hasPaws).toBe(false)
    },
  )

  test('shows the painted picture of a ready-made category, with the paws for Cats', () => {
    const cats = renderArt('Cats')
    expect(cats.picture).toMatch(/categories\/cats.*\.webp/)

    const kitchen = renderArt('Kitchen')
    expect(kitchen.picture).toMatch(/categories\/kitchen.*\.webp/)
    expect(kitchen.hasPaws).toBe(false)
  })

  test('shows the calendar for "Your usual"', () => {
    expect(renderArt('Your usual').picture).toMatch(/categories\/your-usual.*\.webp/)
  })

  test('shows the armchair for "Home"', () => {
    expect(renderArt('Home').picture).toMatch(/categories\/home.*\.webp/)
  })

  test.each(['Other', 'Garden shed', 'Car'])(
    'shows the general picture, hidden from screen readers, for "%s", a category with no picture of its own',
    (name) => {
      const { box, hasPaws, picture } = renderArt(name)

      expect(box).toHaveClass('category-art')
      expect(box).toHaveAttribute('aria-hidden', 'true')
      expect(picture).toMatch(/categories\/general.*\.webp/)
      expect(hasPaws).toBe(false)
    },
  )

  test('shows the paw prints and the general picture for a pet category a household made', () => {
    const { hasPaws, picture } = renderArt('Dog walks')

    expect(hasPaws).toBe(true)
    expect(picture).toMatch(/categories\/general.*\.webp/)
  })
})
