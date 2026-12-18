import { describe, expect, it } from 'vitest'
import { markOf, PERSON_COLORS } from './markOf'

const mia = { id: 4, username: 'Mia', color: 'purple' }
const leo = { id: 9, username: 'leo', color: 'green' }
const max = { id: 12, username: 'Max', color: 'teal' }

describe('the mark of a person', () => {
  it('has the color that the person picked, whatever the order of the list', () => {
    // Highest points first, as the points bar gets them.
    expect(markOf(leo, [leo, mia])).toEqual(markOf(leo, [mia, leo]))
    expect(markOf(leo, [mia, leo])).toEqual({
      letters: 'L',
      fill: 'bg-person-green',
      text: 'text-on-person',
    })
  })

  it('reads the color from the people of the household: a log has only the name', () => {
    expect(markOf({ id: 4, username: 'Mia' }, [mia, leo]).fill).toBe('bg-person-purple')
  })

  it('gives each of the 8 colors its own look', () => {
    const members = PERSON_COLORS.map(({ key }, index) => ({
      id: index,
      username: key,
      color: key,
    }))
    const fills = members.map((member) => markOf(member, members).fill)
    expect(new Set(fills).size).toBe(8)
  })

  it('gives two people with the same first letter two letters', () => {
    const members = [mia, leo, max]
    expect(members.map((member) => markOf(member, members).letters)).toEqual(['Mi', 'L', 'Ma'])
  })

  it('keeps a first letter outside the basic letters whole', () => {
    expect(markOf({ ...mia, username: 'émile' }, [{ ...mia, username: 'émile' }]).letters).toBe('É')
    expect(markOf(mia, [{ ...mia, username: '😀 Kid' }]).letters).toBe('😀')
  })

  it('is grey for someone who is not in the household any more', () => {
    expect(markOf({ id: 2, username: 'Deleted member' }, [mia, leo])).toEqual({
      letters: 'D',
      fill: 'bg-muted',
      text: 'text-board',
    })
  })
})
