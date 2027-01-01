// The colors, letters and places in the points list: the same as on the podium
// above it.

import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Podium from '../art/Podium'
import PointsList from './PointsList'

function member(id, username, color, points) {
  return { id, username, role: 'member', color, points }
}

function renderPage(members) {
  const { container } = render(
    <>
      <Podium members={members} />
      <PointsList members={members} streaks={[]} userId={1} onOpen={() => {}} />
    </>,
  )
  return container
}

function row(name) {
  return within(screen.getByRole('list', { name: 'Points' }))
    .getByText(name)
    .closest('li')
}

// The letters before a name, and the colors of the square and of the bar.
function markOfRow(name) {
  const [bar, mark] = ['.h-full', '.size-8'].map((selector) => row(name).querySelector(selector))
  const colorOf = (element) => element.className.match(/bg-person-(\w+)/)[1]
  return { letters: mark.textContent, mark: colorOf(mark), bar: colorOf(bar) }
}

// The steps from left to right: their letters and color.
function steps(container) {
  return [...container.querySelectorAll('.step')].map((step) => ({
    letters: step.querySelector('text').textContent,
    color: step.style.getPropertyValue('--step'),
  }))
}

describe('the people in the points list and on the podium', () => {
  it('shows each person in their own color: the square, the bar and the step', () => {
    const container = renderPage([
      member(1, 'Alex', 'purple', 20),
      member(2, 'Sam', 'green', 13),
      member(3, 'robin', 'orange', 9),
      member(4, 'Kim', 'teal', 4),
    ])

    expect(markOfRow('Alex')).toEqual({ letters: 'A', mark: 'purple', bar: 'purple' })
    expect(markOfRow('Sam')).toEqual({ letters: 'S', mark: 'green', bar: 'green' })
    expect(markOfRow('robin')).toEqual({ letters: 'R', mark: 'orange', bar: 'orange' })
    expect(markOfRow('Kim')).toEqual({ letters: 'K', mark: 'teal', bar: 'teal' })
    // Left to right: 2nd, 1st, 3rd.
    expect(steps(container)).toEqual([
      { letters: 'S', color: 'var(--color-person-green)' },
      { letters: 'A', color: 'var(--color-person-purple)' },
      { letters: 'R', color: 'var(--color-person-orange)' },
    ])
  })

  it('reads the place of the top 3 in words, and a tie shares it', () => {
    renderPage([
      member(1, 'Alex', 'blue', 11),
      member(2, 'Max', 'green', 11),
      member(3, 'Lee', 'yellow', 5),
      member(4, 'Kim', 'pink', 2),
    ])

    expect(within(row('Alex')).getByText('1st place')).toBeInTheDocument()
    expect(within(row('Max')).getByText('1st place')).toBeInTheDocument()
    expect(within(row('Lee')).getByText('3rd place')).toBeInTheDocument()
    expect(within(row('Kim')).queryByText(/place/)).not.toBeInTheDocument()
  })

  it('says how many days someone was off, and nothing for none', () => {
    renderPage([
      { ...member(1, 'Alex', 'blue', 11), daysOff: 4 },
      { ...member(2, 'Max', 'green', 8), daysOff: 1 },
      { ...member(3, 'Lee', 'yellow', 5), daysOff: 0 },
    ])

    expect(row('Alex')).toHaveTextContent('4 days off')
    expect(row('Max')).toHaveTextContent('1 day off')
    expect(row('Lee')).not.toHaveTextContent('off')
  })

  it('says that a streak waits on a day off, until there is a log', () => {
    const today = { day: '2026-12-30', off: true, logged: false }
    const streaks = [
      { id: 1, streak: 9, days: [today] },
      { id: 2, streak: 5, days: [{ ...today, logged: true }] },
      { id: 3, streak: 0, days: [today] },
    ]
    const members = [
      member(1, 'Alex', 'blue', 11),
      member(2, 'Max', 'green', 8),
      member(3, 'Lee', 'yellow', 5),
    ]
    render(<PointsList members={members} streaks={streaks} userId={1} onOpen={() => {}} />)

    expect(row('Alex')).toHaveTextContent('9 days in a row, waits')
    expect(row('Max')).toHaveTextContent(/5 days in a row$/)
    expect(row('Lee')).toHaveTextContent('No streak now')
  })

  it('shows two letters in the list and on the step when two people share an initial', () => {
    const container = renderPage([
      member(1, 'Sam', 'blue', 9),
      member(2, 'Kim', 'green', 8),
      member(3, 'Lee', 'yellow', 7),
      member(4, 'Sol', 'orange', 1),
    ])

    expect(markOfRow('Sam').letters).toBe('Sa')
    expect(markOfRow('Sol').letters).toBe('So')
    expect(steps(container).map((step) => step.letters)).toEqual(['K', 'Sa', 'L'])
  })

  it('reads the place once: the "Top" tag is hidden from screen readers', () => {
    renderPage([member(1, 'Alex', 'blue', 20), member(2, 'Sam', 'green', 13)])

    expect(within(row('Alex')).getByText('Top')).toHaveAttribute('aria-hidden', 'true')
  })

  it('shows the colors but no places before anyone has points', () => {
    const container = renderPage([member(1, 'Alex', 'blue', 0), member(2, 'Sam', 'green', 0)])

    expect(markOfRow('Sam').mark).toBe('green')
    expect(screen.queryByText(/place/)).not.toBeInTheDocument()
    expect(steps(container)).toEqual([])
  })
})
