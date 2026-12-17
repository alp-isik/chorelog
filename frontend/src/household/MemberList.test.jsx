// The place badges in the points list: the same people, letters and colors
// as the steps of the podium above it.

import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Podium from '../art/Podium'
import MemberList from './MemberList'

const me = { id: 1, username: 'Alex', role: 'member' }

function member(id, username, points) {
  return { id, username, role: 'member', points }
}

function renderPage(members) {
  const { container } = render(
    <>
      <Podium members={members} />
      <MemberList
        members={members}
        me={me}
        focusAfterChange={{ current: null }}
        onChanged={() => {}}
      />
    </>,
  )
  return container
}

function row(name) {
  return within(screen.getByRole('list', { name: 'Points' }))
    .getByText(name)
    .closest('li')
}

// Each badge's letters, place class and spoken text, by name.
function badgeOf(name) {
  const badge = row(name).querySelector('.place-badge')
  if (!badge) {
    return null
  }
  return {
    label: badge.querySelector('[aria-hidden="true"]').textContent,
    color: [...badge.classList].find((className) => /^place-\d$/.test(className)),
    spoken: badge.querySelector('.sr-only').textContent,
  }
}

// The steps from left to right: their letters and place class.
function steps(container) {
  return [...container.querySelectorAll('.place-step')].map((step) => ({
    label: step.querySelector('text').textContent,
    color: [...step.classList].find((className) => /^place-\d$/.test(className)),
  }))
}

describe('place badges in the points list', () => {
  it('gives the top 3 with points the letters and color of their step, and the 4th none', () => {
    const container = renderPage([
      member(1, 'Alex', 20),
      member(2, 'Sam', 13),
      member(3, 'robin', 9),
      member(4, 'Kim', 4),
    ])

    expect(badgeOf('Alex')).toEqual({ label: 'A', color: 'place-1', spoken: '1st place' })
    expect(badgeOf('Sam')).toEqual({ label: 'S', color: 'place-2', spoken: '2nd place' })
    expect(badgeOf('robin')).toEqual({ label: 'R', color: 'place-3', spoken: '3rd place' })
    expect(badgeOf('Kim')).toBeNull()
    // Left to right: 2nd, 1st, 3rd.
    expect(steps(container)).toEqual([
      { label: 'S', color: 'place-2' },
      { label: 'A', color: 'place-1' },
      { label: 'R', color: 'place-3' },
    ])
  })

  it('gives a tie the same place and color, on the steps and the badges', () => {
    const container = renderPage([member(1, 'Alex', 11), member(2, 'Max', 11), member(3, 'Lee', 5)])

    expect(badgeOf('Alex')).toEqual({ label: 'A', color: 'place-1', spoken: '1st place' })
    expect(badgeOf('Max')).toEqual({ label: 'M', color: 'place-1', spoken: '1st place' })
    expect(badgeOf('Lee')).toEqual({ label: 'L', color: 'place-3', spoken: '3rd place' })
    expect(steps(container).map((step) => step.color)).toEqual(['place-1', 'place-1', 'place-3'])
  })

  it('shows the two letters of the step when two share an initial', () => {
    const container = renderPage([member(1, 'Sam', 9), member(2, 'Sol', 8), member(3, 'Kim', 7)])

    expect(badgeOf('Sam').label).toBe('Sa')
    expect(badgeOf('Sol').label).toBe('So')
    expect(steps(container).map((step) => step.label)).toEqual(['So', 'Sa', 'K'])
  })

  it('reads the place once: the "Top" tag is hidden from screen readers next to a badge', () => {
    renderPage([member(1, 'Alex', 20), member(2, 'Sam', 13)])

    expect(within(row('Alex')).getByText('Top')).toHaveAttribute('aria-hidden', 'true')
  })

  it('shows no badges before anyone has points', () => {
    renderPage([member(1, 'Alex', 0), member(2, 'Sam', 0)])

    expect(badgeOf('Alex')).toBeNull()
    expect(badgeOf('Sam')).toBeNull()
  })
})
