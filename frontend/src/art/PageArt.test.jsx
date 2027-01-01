import { fireEvent, render } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import PageArt from './PageArt'

function renderArt() {
  const { container } = render(<PageArt name="pages/login-door" />)
  return { frame: container.firstChild, image: container.querySelector('img') }
}

describe('PageArt', () => {
  test('keeps the room of the picture, and hides it from screen readers', () => {
    const { frame, image } = renderArt()

    expect(frame).toHaveAttribute('aria-hidden', 'true')
    expect(image).toHaveAttribute('alt', '')
    expect(image).toHaveAttribute('width')
    expect(image).toHaveAttribute('height')
    expect(image.getAttribute('src')).toMatch(/login-door.*\.webp/)
  })

  test('shows the soft block until the picture has loaded', () => {
    const { frame, image } = renderArt()
    expect(frame).toHaveAttribute('data-state', 'loading')

    fireEvent.load(image)

    expect(frame).toHaveAttribute('data-state', 'loaded')
  })

  test('shows a picture that was there before at once', () => {
    const { container, unmount } = render(<PageArt name="pages/points-trophies" />)
    fireEvent.load(container.querySelector('img'))
    unmount()

    const again = render(<PageArt name="pages/points-trophies" />).container.firstChild
    expect(again).toHaveAttribute('data-state', 'loaded')
    expect(again).toHaveClass('page-art-again')
  })

  test('keeps the soft block, at the same size, when the picture fails', () => {
    const { frame, image } = renderArt()
    const size = [image.getAttribute('width'), image.getAttribute('height')]

    fireEvent.error(image)

    expect(frame).toHaveAttribute('data-state', 'failed')
    expect([image.getAttribute('width'), image.getAttribute('height')]).toEqual(size)
  })
})
