import { render } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { CategoryArt } from './ChoreArt'
import { categoryPictures } from './categoryPictures'

// A household with three categories of its own besides the ready-made ones.
const PICTURES = categoryPictures([
  { id: 1, name: 'Kitchen' },
  { id: 2, name: 'Gym' },
  { id: 3, name: 'Car' },
  { id: 4, name: 'Dog walks' },
])

function renderArt(name, pictures = PICTURES) {
  const { container } = render(<CategoryArt name={name} pictures={pictures} />)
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

  test('shows the calendar for "Your usual" and the armchair for "Home"', () => {
    expect(renderArt('Your usual').picture).toMatch(/categories\/your-usual.*\.webp/)
    expect(renderArt('Home').picture).toMatch(/categories\/home.*\.webp/)
  })

  test('shows the cats picture and the paw prints for a pet category a household made', () => {
    const { hasPaws, picture } = renderArt('Dog walks')

    expect(hasPaws).toBe(true)
    expect(picture).toMatch(/categories\/cats.*\.webp/)
  })

  test('shows a different general picture, hidden from screen readers, for each category with no known word', () => {
    const gym = renderArt('Gym')
    const car = renderArt('Car')

    expect(gym.box).toHaveAttribute('aria-hidden', 'true')
    expect(gym.picture).toMatch(/categories\/general\/.*\.webp/)
    expect(car.picture).toMatch(/categories\/general\/.*\.webp/)
    expect(gym.picture).not.toBe(car.picture)
  })

  test('keeps an empty box for a category with no known word while the categories load', () => {
    const { box, picture } = renderArt('Gym', null)

    expect(box).toHaveClass('category-art')
    expect(box).toBeEmptyDOMElement()
    expect(picture).toBeNull()
  })
})
