// The colors a person can have, in the order that new people get them. The app has the same names
// (frontend/src/people/markOf.js).
const PERSON_COLORS = ['blue', 'green', 'yellow', 'orange', 'pink', 'purple', 'teal', 'brown']

// The color for someone who comes into a household: the one that the fewest people have, so a free
// one when there is one. ownColor is the one they had before, or null: they keep it when no other
// is freer.
function colorFor(ownColor, takenColors) {
  const usesOf = (color) => takenColors.filter((taken) => taken === color).length
  const fewest = Math.min(...PERSON_COLORS.map(usesOf))
  if (ownColor && usesOf(ownColor) === fewest) {
    return ownColor
  }
  return PERSON_COLORS.find((color) => usesOf(color) === fewest)
}

module.exports = { PERSON_COLORS, colorFor }
