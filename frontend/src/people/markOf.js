// The color and the letters of a person, the same on the points bar, on a
// chore's page and in the logs. The colors go by the order of the accounts
// (the id), so a person keeps their color when the points change. After 4
// people the colors come round again: the letters and the names tell them
// apart. Someone who is not in the household any more is grey.

import { nameLetters } from './nameLetters'

const COLORS = [
  { fill: 'bg-marker', text: 'text-on-marker' },
  { fill: 'bg-tick', text: 'text-on-tick' },
  { fill: 'bg-sticky', text: 'text-on-sticky' },
  { fill: 'bg-paper', text: 'text-ink' },
]
const NO_COLOR = { fill: 'bg-muted', text: 'text-board' }

// { letters, fill, text }: the letters, and the classes for the fill and for
// the letters on it. person: { id, username }. members: the people in the
// household now.
export function markOf(person, members) {
  const inOrder = [...members].sort((a, b) => a.id - b.id)
  const index = inOrder.findIndex((member) => member.id === person.id)
  if (index === -1) {
    return { letters: nameLetters([person.username])[0], ...NO_COLOR }
  }
  return {
    letters: nameLetters(inOrder.map((member) => member.username))[index],
    ...COLORS[index % COLORS.length],
  }
}
