// Two chores of a household may have the same name, such as "Change the bed sheets" in two bedrooms.
// Where a list shows chores without the heading of their place, the app then says the place too.

const { Chore } = require('../models')

// The chores that have the name of another one: Set(chore id). chores: [{ id, name }].
function sharingName(chores) {
  const countOf = new Map()
  const nameOf = (chore) => chore.name.trim().toLowerCase()
  for (const chore of chores) {
    countOf.set(nameOf(chore), (countOf.get(nameOf(chore)) ?? 0) + 1)
  }
  return new Set(chores.filter((chore) => countOf.get(nameOf(chore)) > 1).map(({ id }) => id))
}

// Of all chores of the household. The archived ones count too, as their logs stay in the numbers.
async function sharingNameInHousehold(householdId) {
  return sharingName(await Chore.findAll({ where: { householdId }, attributes: ['id', 'name'] }))
}

// What the query of a chore needs for placeOf.
const PLACE_FIELDS = ['roomScope', 'roomKind', 'roomId']

// Where a chore belongs, for a list of chores: { sharesName, roomScope, roomKind, roomId, category }.
// chore: read with PLACE_FIELDS and its category. sharing: from one of the two above.
function placeOf(chore, sharing) {
  const { roomScope, roomKind, roomId, category } = chore
  return {
    sharesName: sharing.has(chore.id),
    roomScope,
    roomKind,
    roomId,
    category: category ? { name: category.name } : null,
  }
}

module.exports = { PLACE_FIELDS, placeOf, sharingName, sharingNameInHousehold }
