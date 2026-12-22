// The colors a person can have. A new person gets them in this order. The app
// draws the same keys (frontend/src/people/markOf.js).
const PERSON_COLORS = ['blue', 'green', 'yellow', 'orange', 'pink', 'purple', 'teal', 'brown']

// The color for someone who comes into a household. ownColor: the one they had
// before, or null. takenColors: those of the people in it. The first free one, or
// with more than 8 people the first of those that the fewest people have. A person
// keeps their own color when no other is freer.
function colorFor(ownColor, takenColors) {
  const usesOf = (color) => takenColors.filter((taken) => taken === color).length
  const fewest = Math.min(...PERSON_COLORS.map(usesOf))
  if (ownColor && usesOf(ownColor) === fewest) {
    return ownColor
  }
  return PERSON_COLORS.find((color) => usesOf(color) === fewest)
}

module.exports = { PERSON_COLORS, colorFor }
