// On a wide window the cards of a list stand in two columns (room-cards.css): the rooms on Chores, the days
// on History and the floors on Rooms. Which one a card stands in goes by its number of rows. On Chores,
// a log adds no row, so nothing moves when a chore is logged, and edit mode counts the same, so a room
// keeps its side when it starts.

// About the height of the parts of a card, in px.
const HEADING = 60
const ROW = 78
const TWO_SMALL_ROWS = 56
// A column that is this much longer leaves a hole next to it, about two rows.
const HOLE = 150

// The height of a card with so many rows, and so many small ones (SmallChoreRow), two on a line.
export function cardHeight(rows, smallRows = 0) {
  return HEADING + rows * ROW + Math.ceil(smallRows / 2) * TWO_SMALL_ROWS
}

// The cards go left, right, left, right. One stays under the card before it only when the other column
// is a lot longer. A single card gets both columns. null: a card that only edit mode has. It stands under
// the one before it, and changes the side or the width of no other card.
export function sidesOf(heights) {
  const inTheList = heights.filter((height) => height !== null)
  if (inTheList.length < 2) {
    return heights.map(() => 'both')
  }
  const ends = { left: 0, right: 0 }
  let last = null
  return heights.map((height) => {
    if (height === null) {
      return last ?? 'both'
    }
    const other = last === 'left' ? 'right' : 'left'
    const side = last === null || ends[other] - ends[last] < HOLE ? other : last
    ends[side] += height
    last = side
    return side
  })
}
