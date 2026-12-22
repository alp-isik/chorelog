import { describe, expect, test } from 'vitest'
import { podiumPeople } from './podiumPeople'

function member(id, username, points) {
  return { id, username, role: 'member', points }
}

// Who stands where, from left to right: ['Sam 2', 'Alex 1'].
function stepsOf(members) {
  return podiumPeople(members).map((person) => `${person.username} ${person.place}`)
}

describe('podiumPeople', () => {
  test('puts the top 3 on the steps: 2nd, 1st, 3rd from the left', () => {
    const members = [
      member(1, 'Alex', 20),
      member(2, 'Sam', 13),
      member(3, 'robin', 9),
      member(4, 'Kim', 4),
    ]
    expect(stepsOf(members)).toEqual(['Sam 2', 'Alex 1', 'robin 3'])
  })

  test('2 people with points get 2 steps: 2nd, then 1st', () => {
    const members = [member(1, 'Jo', 8), member(2, 'Max', 5), member(3, 'Lee', 0)]
    expect(stepsOf(members)).toEqual(['Max 2', 'Jo 1'])
  })

  test('1 person with points gets 1 step', () => {
    const members = [member(1, 'Jo', 3), member(2, 'Max', 0), member(3, 'Lee', 0)]
    expect(stepsOf(members)).toEqual(['Jo 1'])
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

  test('a tie for 3rd leaves nobody out', () => {
    const members = [
      member(1, 'Jo', 11),
      member(2, 'Max', 6),
      member(3, 'Lee', 4),
      member(4, 'Kim', 4),
      member(5, 'Ann', 1),
    ]
    expect(stepsOf(members)).toEqual(['Max 2', 'Jo 1', 'Lee 3', 'Kim 3'])
  })

  test('two people with a tie for 1st get two steps of the 1st height', () => {
    const members = [member(1, 'Jo', 4), member(2, 'Max', 4)]
    expect(podiumPeople(members).map((person) => person.place)).toEqual([1, 1])
  })
})
