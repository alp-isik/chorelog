// Reading the chores of a household: one of them, the list with the last logs of each, and the
// archived ones.

const { Category, Chore, ChoreOption, Household } = require('../models')
const AppError = require('../utils/AppError')
const { withLastLogs } = require('./lastLogs')
const { toChoreResponse } = require('./points')
const { sharingName, sharingNameInHousehold } = require('./sharedNames')

// Options are sorted by id: the order they were created in.
const optionsInclude = { model: ChoreOption, as: 'options' }
const optionsOrder = [optionsInclude, 'id', 'ASC']
const categoryInclude = { model: Category, as: 'category' }
// The household's time zone, to know when today starts.
const householdInclude = { model: Household, as: 'household', attributes: ['timeZone'] }

// Throws a 404 when the chore is not there, or is in another household.
async function findChoreInHousehold(id, householdId, query = {}) {
  const chore = await Chore.findOne({ where: { id, householdId }, ...query })
  if (!chore) {
    throw new AppError(404, 'This chore is gone already.')
  }
  return chore
}

// Every answer with one chore has the same shape: the chore with its options and its
// category, like the list (which also says when each was last logged). Read again
// after the change: a chore deleted at the same moment is gone, so 404.
async function readChore(id, householdId) {
  const chore = await findChoreInHousehold(id, householdId, {
    include: [optionsInclude, categoryInclude],
    order: [optionsOrder],
  })
  return toChoreResponse(chore)
}

async function listChores({ id, householdId }) {
  const chores = await Chore.findAll({
    where: { householdId, isActive: true },
    include: [optionsInclude, categoryInclude, householdInclude],
    order: [[categoryInclude, 'name', 'ASC'], ['name', 'ASC'], optionsOrder],
  })
  const listed = await withLastLogs(chores, id)
  // The archived ones are not in this list.
  const sharing = sharingName(listed)
  return listed.map((chore) => ({ ...chore, sharesName: sharing.has(chore.id) }))
}

// The ones archived last come first.
async function listArchivedChores(householdId) {
  const [chores, sharing] = await Promise.all([
    Chore.findAll({
      where: { householdId, isActive: false },
      include: [optionsInclude, categoryInclude],
      order: [['updatedAt', 'DESC'], optionsOrder],
    }),
    sharingNameInHousehold(householdId),
  ])
  return chores.map((chore) => ({ ...toChoreResponse(chore), sharesName: sharing.has(chore.id) }))
}

module.exports = {
  householdInclude,
  findChoreInHousehold,
  readChore,
  listChores,
  listArchivedChores,
}
