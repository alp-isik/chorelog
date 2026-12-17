import { describe, expect, test } from 'vitest'
import { podiumPeople } from './podiumPeople'

function member(id, username, points) {
  return { id, username, role: 'member', points }
}

describe('podiumPeople', () => {
  test('puts the top 3 on the steps, with their initials', () => {
    const members = [
      member(1, 'Alex', 20),
      member(2, 'Sam', 13),
      member(3, 'robin', 9),
      member(4, 'Kim', 4),
    ]
    expect(podiumPeople(members)).toEqual([
      { id: 1, place: 1, label: 'A' },
      { id: 2, place: 2, label: 'S' },
      { id: 3, place: 3, label: 'R' },
    ])
  })

  test('people with the same points share a place', () => {
    const members = [member(1, 'Jo', 11), member(2, 'Max', 11), member(3, 'Lee', 5)]
    expect(podiumPeople(members).map((person) => person.place)).toEqual([1, 1, 3])
  })

  test('a tie for 2nd gives two steps of the 2nd height', () => {
    const members = [member(1, 'Jo', 11), member(2, 'Max', 6), member(3, 'Lee', 6)]
    expect(podiumPeople(members).map((person) => person.place)).toEqual([1, 2, 2])
  })

  test('only people with points stand on it', () => {
    const members = [member(1, 'Jo', 3), member(2, 'Max', 0), member(3, 'Lee', 0)]
    expect(podiumPeople(members)).toEqual([{ id: 1, place: 1, label: 'J' }])
    expect(podiumPeople([member(1, 'Jo', 0)])).toEqual([])
    expect(podiumPeople([])).toEqual([])
  })

  test('two people with the same initial get two letters', () => {
    const members = [member(1, 'Sam', 9), member(2, 'Sol', 8), member(3, 'Kim', 7)]
    expect(podiumPeople(members).map((person) => person.label)).toEqual(['Sa', 'So', 'K'])
  })

  test('an initial outside the basic letters stays whole', () => {
    expect(podiumPeople([member(1, 'émile', 2)])[0].label).toBe('É')
    expect(podiumPeople([member(1, '😀 Kid', 2)])[0].label).toBe('😀')
  })
})
