// Changing the chores of a household: adding, editing, archiving and deleting them. Reading them is
// in readChores.js, what a chore can be in choreInput.js, and their options in choreOption.js.

const { sequelize, Chore, ChoreOption, Log } = require('../models')
const AppError = require('../utils/AppError')
const { OWNER_ONLY } = require('../utils/roles')
const { parseId } = require('../utils/wholeNumber')
const { checkEdit, checkNewChore, checkRoom } = require('./choreInput')
const { checkRoomForChore } = require('./choreLimits')
const { sortUnderKinds } = require('./dinnerKinds')
const { lockAsAdmin } = require('./householdLocks')
const { pointsColumns } = require('./points')
const { findChoreInHousehold, readChore } = require('./readChores')

// The fields that an edit can change.
const EDITABLE_FIELDS = [
  'name',
  'description',
  'categoryId',
  'basePoints',
  'priority',
  'requiresNote',
  'membersAddOptions',
  'roomScope',
  'roomKind',
  'roomId',
  'roomPoints',
]

// As many as a household can have on its list (choreLimits.js).
const MAX_CHANGED_AT_ONCE = 300

// The id of the chore this person added before with the same requestId: its
// answer got lost, and the app tries again. null when there is none.
async function findSentChoreId(currentUser, requestId, transaction) {
  if (typeof requestId !== 'string') {
    return null
  }
  const chore = await Chore.findOne({
    where: { createdByUserId: currentUser.id, householdId: currentUser.householdId, requestId },
    attributes: ['id'],
    transaction,
  })
  return chore ? chore.id : null
}

// Saves a new chore with its options. options: [{ label, points }], or undefined for a chore
// with no list. withKinds: it gets the kinds of dinner, with the options under them.
async function saveNewChore(fields, { options, withKinds }, transaction) {
  const chore = await Chore.create(
    {
      ...fields,
      hasOptions: options !== undefined,
      // With options: the points of an option a member adds, and of a log with no option.
      basePoints: options ? (fields.basePoints ?? 0) : fields.basePoints,
    },
    { transaction },
  )

  // One at a time, in order: their ids decide the order they are shown in. Where members
  // add options, one worth the same as the chore follows it, like one that is added later.
  const newOptions = []
  for (const { label, points } of options ?? []) {
    const worth = chore.membersAddOptions ? pointsColumns(points, chore.basePoints) : { points }
    newOptions.push(
      await ChoreOption.create({ choreId: chore.id, label, ...worth }, { transaction }),
    )
  }
  if (withKinds) {
    await sortUnderKinds(chore, newOptions, transaction)
  }
  return chore
}

// All of it is under the household lock: two tries with one requestId give one chore, and
// two chores at once can't pass a limit.
async function createChore(currentUser, input) {
  const { householdId } = currentUser
  const choreId = await sequelize.transaction(async (transaction) => {
    await lockAsAdmin(currentUser, transaction)
    const sentId = await findSentChoreId(currentUser, input.requestId, transaction)
    if (sentId !== null) {
      return sentId
    }
    await checkNewChore(input, householdId, transaction)

    const fields = {
      name: input.name,
      description: input.description,
      categoryId: input.categoryId,
      basePoints: input.basePoints,
      priority: input.priority,
      requiresNote: input.requiresNote,
      membersAddOptions: input.membersAddOptions,
      roomScope: input.roomScope,
      roomKind: input.roomScope === 'kind' ? input.roomKind : null,
      roomId: input.roomScope === 'room' ? input.roomId : null,
      roomPoints: input.roomPoints,
      requestId: input.requestId,
      householdId,
      createdByUserId: currentUser.id,
    }
    const options = input.hasOptions ? input.options : undefined
    const chore = await saveNewChore(fields, { options, withKinds: input.withKinds }, transaction)
    return chore.id
  })
  return readChore(choreId, householdId)
}

// Edits in place, only the fields that are sent: the chore keeps its id and its logs. New
// points or a new priority also change the points of past logs.
// Under the household lock, like every change to an option: the last one can't go at the moment this
// makes the list fixed.
async function saveEdit(chore, input, transaction) {
  await checkEdit(chore, input, transaction)

  for (const field of EDITABLE_FIELDS) {
    if (input[field] !== undefined) {
      chore[field] = input[field]
    }
  }
  if (chore.roomScope !== 'kind') {
    chore.roomKind = null
  }
  if (chore.roomScope !== 'room') {
    chore.roomId = null
  } else if (input.roomScope !== undefined || input.roomId !== undefined) {
    // Only a place that is picked now: a chore whose room is gone can still get another name.
    await checkRoom(chore.roomId, chore.householdId, transaction)
  }
  await chore.save({ transaction })
}

async function updateChore(currentUser, choreId, input) {
  const { householdId } = currentUser
  await sequelize.transaction(async (transaction) => {
    await lockAsAdmin(currentUser, transaction)
    const chore = await findChoreInHousehold(choreId, householdId, { transaction })
    await saveEdit(chore, input, transaction)
  })
  return readChore(choreId, householdId)
}

function checkManyChores(list, name) {
  if (!Array.isArray(list) || list.length === 0) {
    throw new AppError(400, `${name} must be a list with at least one chore.`)
  }
  if (list.length > MAX_CHANGED_AT_ONCE) {
    throw new AppError(400, `You can change at most ${MAX_CHANGED_AT_ONCE} chores at once.`)
  }
}

// Changes all of them or none: change(chore, transaction) runs for each one, and its error takes the
// others back. A chore that is gone is no error, and one of another household counts as gone. Returns
// the ids of the chores that are there.
async function changeChores(currentUser, ids, change) {
  return sequelize.transaction(async (transaction) => {
    await lockAsAdmin(currentUser, transaction)
    const chores = await Chore.findAll({
      where: { id: ids, householdId: currentUser.householdId },
      order: [['id', 'ASC']],
      transaction,
    })
    for (const chore of chores) {
      await change(chore, transaction)
    }
    return chores.map(({ id }) => id)
  })
}

// edits: [{ id, ...fields }], each with the fields of updateChore.
async function updateChores(currentUser, edits) {
  checkManyChores(edits, 'chores')
  const byId = new Map(edits.map((edit) => [parseId(edit?.id), edit]))
  return changeChores(currentUser, [...byId.keys()], (chore, transaction) =>
    saveEdit(chore, byId.get(chore.id), transaction),
  )
}

async function archiveChores(currentUser, ids) {
  checkManyChores(ids, 'ids')
  return changeChores(currentUser, ids.map(parseId), (chore, transaction) =>
    chore.update({ isActive: false }, { transaction }),
  )
}

// isActive false archives a chore, true brings it back.
async function setChoreActive(currentUser, choreId, isActive) {
  await sequelize.transaction(async (transaction) => {
    await lockAsAdmin(currentUser, transaction)
    const chore = await findChoreInHousehold(choreId, currentUser.householdId, { transaction })
    if (isActive && !chore.isActive) {
      await checkRoomForChore(currentUser.householdId, transaction)
    }
    chore.isActive = isActive
    await chore.save({ transaction })
  })

  return readChore(choreId, currentUser.householdId)
}

// Deletes a chore with its options and its logs. An admin can delete an active one that nobody ever
// logged. One with logs must be archived first, and an archived one is for the owner, with its exact
// name as confirmName. Returns the name.
async function deleteChore(currentUser, choreId, confirmName) {
  // Under the household lock: a "Bring back" at the same moment either comes first, so
  // the check refuses, or waits and finds no chore.
  return sequelize.transaction(async (transaction) => {
    const { actor } = await lockAsAdmin(currentUser, transaction)
    // The lock waits for a log of this chore that is being saved, so the count below has it.
    const chore = await findChoreInHousehold(choreId, currentUser.householdId, {
      lock: true,
      transaction,
    })
    if (chore.isActive) {
      const timesLogged = await Log.count({ where: { choreId: chore.id }, transaction })
      if (timesLogged > 0) {
        throw new AppError(400, 'This chore has logs. Archive it first, then delete it for good.')
      }
    } else if (actor.role !== 'owner') {
      throw new AppError(403, OWNER_ONLY)
    } else if (confirmName !== chore.name) {
      // The app sends the name from its list, so the chore got a new one since then.
      throw new AppError(400, 'This chore has another name now. Type the new one to delete it.')
    }
    await chore.destroy({ transaction }) // cascades to ChoreOptions and Logs
    return chore.name
  })
}

module.exports = {
  saveNewChore,
  createChore,
  updateChore,
  updateChores,
  archiveChores,
  setChoreActive,
  deleteChore,
}
