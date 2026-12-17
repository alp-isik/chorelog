import { describe, expect, test } from 'vitest'
import { podiumPeople } from './podiumPeople'

function member(id, username, points) {
  return { id, username, role: 'member', points }
}

describe('podiumPeople', () => {
  test('puts the top 3 on the steps with their initials: 2nd, 1st, 3rd from the left', () => {
    const members = [
      member(1, 'Alex', 20),
      member(2, 'Sam', 13),
      member(3, 'robin', 9),
      member(4, 'Kim', 4),
    ]
    expect(podiumPeople(members)).toEqual([
      { id: 2, place: 2, label: 'S' },
      { id: 1, place: 1, label: 'A' },
      { id: 3, place: 3, label: 'R' },
    ])
  })

  test('2 people with points get 2 steps: 2nd, then 1st', () => {
    const members = [member(1, 'Jo', 8), member(2, 'Max', 5), member(3, 'Lee', 0)]
    expect(podiumPeople(members)).toEqual([
      { id: 2, place: 2, label: 'M' },
      { id: 1, place: 1, label: 'J' },
    ])
  })

  test('1 person with points gets 1 step', () => {
    const members = [member(1, 'Jo', 3), member(2, 'Max', 0), member(3, 'Lee', 0)]
    expect(podiumPeople(members)).toEqual([{ id: 1, place: 1, label: 'J' }])
  })

  test('nobody stands on it before anyone has points', () => {
    expect(podiumPeople([member(1, 'Jo', 0)])).toEqual([])
    expect(podiumPeople([])).toEqual([])
  })

  test('people with the same points share a place', () => {
    const members = [member(1, 'Jo', 11), member(2, 'Max', 11), member(3, 'Lee', 5)]
    expect(podiumPeople(members).map((person) => person.place)).toEqual([1, 1, 3])
  })

  test('a tie for 2nd gives two steps of the 2nd height', () => {
    const members = [member(1, 'Jo', 11), member(2, 'Max', 6), member(3, 'Lee', 6)]
    expect(podiumPeople(members).map((person) => person.place)).toEqual([2, 1, 2])
  })

  test('two people with a tie for 1st get two steps of the 1st height', () => {
    const members = [member(1, 'Jo', 4), member(2, 'Max', 4)]
    expect(podiumPeople(members).map((person) => person.place)).toEqual([1, 1])
  })

  test('two people with the same initial get two letters', () => {
    const members = [member(1, 'Sam', 9), member(2, 'Sol', 8), member(3, 'Kim', 7)]
    expect(podiumPeople(members).map((person) => person.label)).toEqual(['So', 'Sa', 'K'])
  })

  test('an initial outside the basic letters stays whole', () => {
    expect(podiumPeople([member(1, 'émile', 2)])[0].label).toBe('É')
    expect(podiumPeople([member(1, '😀 Kid', 2)])[0].label).toBe('😀')
  })
})
