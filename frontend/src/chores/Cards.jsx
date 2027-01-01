// The parts of the chore list as cards, one for each room or group: in the list to log from and in edit
// mode. One under the other, or in two columns on a wide window. The page and a screen reader have them
// in the order in which a person reads them.

import { cardHeight, sidesOf } from '../layout/cardSides'
import '../layout/room-cards.css'

// cards: [{ id, place, rows, smallRows, content }]. place: the view of a group, for listSpot.js. rows,
// smallRows: how many it has. isOnlyInEdit: the list to log from does not have it. isAlone: nothing stands next to it, so a phone draws no card.
export default function Cards({ cards, isAlone = false }) {
  const sides = sidesOf(
    cards.map(({ rows, smallRows, isOnlyInEdit }) =>
      isOnlyInEdit ? null : cardHeight(rows, smallRows),
    ),
  )
  return (
    <div className="room-cards">
      {cards.map(({ id, place, content }, index) => (
        <section
          key={id}
          data-place={place}
          data-side={sides[index]}
          className={isAlone ? 'room-card room-card-alone' : 'room-card'}
        >
          {content}
        </section>
      ))}
    </div>
  )
}
