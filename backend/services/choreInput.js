// Checks what an admin sends for a chore, a new one or an edit: all that the model can't check by
// itself.

const { DINNER_KINDS } = require('../data/dinnerKinds')
const { Category, ChoreOption, Room } = require('../models')
const AppError = require('../utils/AppError')
const { checkFlags } = require('../utils/flags')
const { checkLabelsDiffer, LIST_NEEDS_A_NAME } = require('../utils/optionLabels')
const { toWholeNumber } = require('../utils/wholeNumber')
const { checkListLength, checkRoomForNames, checkRoomForNewChore } = require('./choreLimits')

const OPTIONS_ONLY = 'Only a chore with options can let members add options.'

// Not sent or null means "no category". Every other value must be the id of a category
// in the household, so 0, false and "" are refused too. The id must be a whole number
// (12 or "12"): MySQL would read "12abc" as 12.
async function checkCategory(categoryId, householdId, transaction) {
  if (categoryId === undefined || categoryId === null) {
    return
  }
  const id = toWholeNumber(categoryId)
  const category =
    id === null ? null : await Category.findOne({ where: { id, householdId }, transaction })
  if (!category) {
    throw new AppError(400, 'Category not found.')
  }
}

// The room of a chore that is done in one room: one that the home has now.
async function checkRoom(roomId, householdId, transaction) {
  if (roomId === undefined || roomId === null) {
    throw new AppError(400, 'Pick the room.')
  }
  const id = toWholeNumber(roomId)
  const room =
    id === null
      ? null
      : await Room.findOne({ where: { id, householdId, isActive: true }, transaction })
  if (!room) {
    throw new AppError(400, 'That room is not in this home any more.')
  }
}

// The options of a new chore: a list of objects like { label, points }, each with its own
// name. The model checks the label and the points. Only a chore where members add options
// may start with none: they add the first one.
function checkNewOptions(options, membersAddOptions) {
  const isList =
    Array.isArray(options) && options.every((opt) => typeof opt === 'object' && opt !== null)

  if (membersAddOptions && !isList) {
    throw new AppError(400, 'options must be a list of { label, points }.')
  }
  if (!isList || (options.length === 0 && !membersAddOptions)) {
    throw new AppError(
      400,
      'hasOptions is true, so options must be a list of at least one { label, points }.',
    )
  }
  checkLabelsDiffer(options.map(({ label }) => label))
}

// How many options a new chore gets. One with the name of a kind of dinner counts twice,
// which only matters at the limit.
function countNewOptions({ hasOptions, withKinds, options }) {
  if (!hasOptions) {
    return 0
  }
  return options.length + (withKinds ? DINNER_KINDS.length : 0)
}

// input: the body of the request.
async function checkNewChore(input, householdId, transaction) {
  const { basePoints, hasOptions, requiresNote, membersAddOptions, withKinds } = input
  checkFlags({ hasOptions, requiresNote, membersAddOptions, withKinds })
  if (membersAddOptions && !hasOptions) {
    throw new AppError(400, OPTIONS_ONLY)
  }
  if (withKinds && !membersAddOptions) {
    throw new AppError(400, 'Only a chore where members add options can have kinds.')
  }
  if (!hasOptions && (basePoints === undefined || basePoints === null)) {
    throw new AppError(400, 'The chore needs points, or options with points.')
  }
  if (hasOptions) {
    checkNewOptions(input.options, membersAddOptions)
  }

  const optionCount = countNewOptions(input)
  checkListLength(optionCount)
  await checkCategory(input.categoryId, householdId, transaction)
  if (input.roomScope === 'room') {
    await checkRoom(input.roomId, householdId, transaction)
  }
  await checkRoomForNewChore(householdId, transaction)
  await checkRoomForNames(householdId, optionCount, transaction)
}

async function hasActiveOption(choreId, transaction) {
  const count = await ChoreOption.count({ where: { choreId, isActive: true }, transaction })
  return count > 0
}

// chore: the chore before the edit. Its room is not checked here: what was sent decides with what the
// chore has already (saveEdit in chore.js).
async function checkEdit(chore, input, transaction) {
  const { categoryId, requiresNote, membersAddOptions } = input
  await checkCategory(categoryId, chore.householdId, transaction)
  checkFlags({ requiresNote, membersAddOptions })
  if (membersAddOptions && !chore.hasOptions) {
    throw new AppError(400, OPTIONS_ONLY)
  }
  const becomesFixed = membersAddOptions === false && chore.hasOptions
  if (becomesFixed && !(await hasActiveOption(chore.id, transaction))) {
    throw new AppError(400, LIST_NEEDS_A_NAME)
  }
}

module.exports = { checkNewChore, checkEdit, checkRoom }
