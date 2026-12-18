// The color and the letters of a person, the same on the points bar, on a
// chore's page and in the logs. Each person picks a color in the account settings
// (ColorPicker.jsx), and the API sends it with the people of the household.
// Someone who is not in the household any more is grey.

import { nameLetters } from './nameLetters'

// The same keys as in the API (backend/utils/personColors.js), in the order of
// the picker. The letter is light on a dark color and dark on a light one; at night
// every color is light enough for a dark letter.
const COLORS = {
  blue: { fill: 'bg-person-blue', text: 'text-on-person' },
  green: { fill: 'bg-person-green', text: 'text-on-person' },
  yellow: { fill: 'bg-person-yellow', text: 'text-on-sticky' },
  orange: { fill: 'bg-person-orange', text: 'text-on-sticky' },
  pink: { fill: 'bg-person-pink', text: 'text-on-sticky' },
  purple: { fill: 'bg-person-purple', text: 'text-on-person' },
  teal: { fill: 'bg-person-teal', text: 'text-on-sticky' },
  brown: { fill: 'bg-person-brown', text: 'text-on-person' },
}
const NO_COLOR = { fill: 'bg-muted', text: 'text-board' }

// [{ key, fill, text }]
export const PERSON_COLORS = Object.entries(COLORS).map(([key, classes]) => ({ key, ...classes }))

// { letters, fill, text }: the letters, and the classes for the fill and for
// the letters on it. person: { id, username }. members: the people in the
// household now, with their color.
export function markOf(person, members) {
  const index = members.findIndex((member) => member.id === person.id)
  if (index === -1) {
    return { letters: nameLetters([person.username])[0], ...NO_COLOR }
  }
  return {
    letters: nameLetters(members.map((member) => member.username))[index],
    ...COLORS[members[index].color],
  }
}
