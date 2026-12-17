// The round badge before a name in the points list on the Household page:
// the same letters and color as that person's step on the podium. A screen
// reader reads the place in words, not the letters.

import './drawings.css'

const PLACE_NAMES = { 1: '1st place', 2: '2nd place', 3: '3rd place' }

// person: { place, label } from podiumPeople.
export default function PlaceBadge({ person }) {
  const twoLetters = Array.from(person.label).length > 1
  return (
    <span className={`place-badge place-${person.place}${twoLetters ? ' two-letters' : ''}`}>
      <span aria-hidden="true">{person.label}</span>
      <span className="sr-only">{PLACE_NAMES[person.place]}</span>
    </span>
  )
}
