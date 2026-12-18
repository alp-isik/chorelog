import { describe, expect, it } from 'vitest'
import { markOf } from './markOf'

const mia = { id: 4, username: 'Mia' }
const leo = { id: 9, username: 'leo' }
const max = { id: 12, username: 'Max' }

describe('the mark of a person', () => {
  it('keeps the color when the order of the list changes', () => {
    // Highest points first, as the points bar gets them.
    expect(markOf(leo, [leo, mia])).toEqual(markOf(leo, [mia, leo]))
    expect(markOf(leo, [mia, leo])).toEqual({
      letters: 'L',
      fill: 'bg-tick',
      text: 'text-on-tick',
    })
  })

  it('gives each of 4 people their own color', () => {
    const members = [mia, leo, max, { id: 20, username: 'Sam' }]
    const fills = members.map((member) => markOf(member, members).fill)
    expect(new Set(fills).size).toBe(4)
  })

  it('gives two people with the same first letter two letters', () => {
    const members = [mia, leo, max]
    expect(members.map((member) => markOf(member, members).letters)).toEqual(['Mi', 'L', 'Ma'])
  })

  it('is grey for someone who is not in the household any more', () => {
    expect(markOf({ id: 2, username: 'Deleted member' }, [mia, leo])).toEqual({
      letters: 'D',
      fill: 'bg-muted',
      text: 'text-board',
    })
  })
})
