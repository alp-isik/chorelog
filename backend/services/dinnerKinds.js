// The kinds on the list of a dinner chore, with the dishes under them: Pasta, and
// under it Carbonara. A kind is an option like every other, so "just pasta" is a
// normal log. The kinds and their words are in data/dinnerKinds.js.

const { TaskOption } = require('../models')
const { DINNER_KINDS, OTHER_KIND, kindKeyOf } = require('../data/dinnerKinds')
const { optionPoints, pointsFields } = require('./points')
const { isSameLabel } = require('../utils/optionLabels')

function hasKinds(options) {
  return options.some((option) => option.kindKey !== null)
}

// Every active name at the top is a kind, also one that an admin added.
function isKind(option) {
  return option.parentId === null && option.isActive
}

function findOther(options) {
  return options.find((option) => option.kindKey === OTHER_KIND)
}

// The kind that the words of a new dish pick. Other when no word is sure, or when
// the household removed that kind.
function kindForLabel(label, options) {
  const key = kindKeyOf(label)
  return options.find((option) => option.kindKey === key && isKind(option)) ?? findOther(options)
}

// Gives a chore the kinds it does not have yet, in their order, each worth the same
// as the chore. An option that has the name of a kind becomes that kind, with its logs.
// options: all options of the chore, also the archived ones. Returns them with the kinds.
async function addKinds(task, options, transaction) {
  const all = [...options]
  for (const { key, label } of DINNER_KINDS) {
    const same = all.find((option) => isSameLabel(option.label, label))
    if (same) {
      await same.update({ kindKey: key, isActive: true }, { transaction })
      continue
    }
    const fields = { taskId: task.id, label, points: task.basePoints, followsPoints: true }
    all.push(await TaskOption.create({ ...fields, kindKey: key }, { transaction }))
  }
  return all
}

// Puts an option under a kind. It stays worth what it is worth now, so no past log
// changes: when the kind has other points, the option gets its own.
// options: all options of the chore.
function moveUnder(task, option, kind, options) {
  const oldKind = options.find((other) => other.id === option.parentId)
  const worth = optionPoints(task, { ...option.get(), parent: oldKind })
  option.parentId = kind.id
  if (optionPoints(task, { ...option.get(), parent: kind }) !== worth) {
    option.points = worth
    option.followsPoints = false
  }
}

// Gives a chore its kinds and puts every name on its list under one of them, also the
// archived names. A name worth the same as the chore follows it from now on. Every log
// keeps its option and its points. A chore that has kinds stays as it is, so a second
// run changes nothing. Returns the moves: [{ label, kind }].
async function sortUnderKinds(task, transaction) {
  const old = await TaskOption.findAll({
    where: { taskId: task.id },
    order: [['id', 'ASC']],
    transaction,
  })
  if (hasKinds(old)) {
    return []
  }
  for (const option of old) {
    option.set(pointsFields(option.points, task.basePoints))
  }
  const options = await addKinds(task, old, transaction)

  const moves = []
  for (const option of old) {
    if (option.kindKey === null) {
      const kind = kindForLabel(option.label, options)
      moveUnder(task, option, kind, options)
      moves.push({ label: option.label, kind: kind.label })
    }
    await option.save({ transaction })
  }
  return moves
}

module.exports = { findOther, hasKinds, isKind, kindForLabel, moveUnder, sortUnderKinds }
