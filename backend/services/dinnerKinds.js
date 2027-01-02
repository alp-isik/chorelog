// The kinds on the list of a dinner chore, with the dishes under them: Pasta, and
// under it Carbonara. A kind is an option like every other, so "just pasta" is a
// normal log. The kinds and their words are in data/dinnerKinds.js.

const { DINNER_KINDS, OTHER_KIND, kindKeyOf } = require('../data/dinnerKinds')
const { ChoreOption } = require('../models')
const { isSameLabel } = require('../utils/optionLabels')
const { optionPoints } = require('./points')

function hasKinds(options) {
  return options.some((option) => option.kindKey !== null)
}

// For a list with kinds: every active option at the top is one, also one that an admin added.
function isKind(option) {
  return option.parentId === null && option.isActive
}

// "Other", also after a rename.
function findOtherKind(options) {
  return options.find((option) => option.kindKey === OTHER_KIND)
}

// The kind that the words of a new dish pick. Other when no word is sure, or when
// the household removed that kind.
function kindForLabel(label, options) {
  const key = kindKeyOf(label)
  return (
    options.find((option) => option.kindKey === key && isKind(option)) ?? findOtherKind(options)
  )
}

// The kind a dish is under, or undefined for an option at the top. options: all options of
// the chore.
function kindOf(option, options) {
  return options.find((other) => other.id === option.parentId)
}

// Gives a new chore the kinds, in their order, each worth the same as the chore. An option
// with the name of a kind becomes that kind. Returns all options.
async function addKinds(chore, newOptions, transaction) {
  const all = [...newOptions]
  for (const { key, label } of DINNER_KINDS) {
    const same = newOptions.find((option) => isSameLabel(option.label, label))
    if (same) {
      await same.update({ kindKey: key }, { transaction })
      continue
    }
    const fields = { choreId: chore.id, label, kindKey: key }
    const worth = { points: chore.basePoints, followsPoints: true }
    all.push(await ChoreOption.create({ ...fields, ...worth }, { transaction }))
  }
  return all
}

// Puts an option under a kind. It stays worth what it is worth now, so no past log
// changes: when the kind has other points, the option gets its own.
// options: all options of the chore.
function moveUnder(chore, option, kind, options) {
  const worth = optionPoints(chore, { ...option.get(), parent: kindOf(option, options) })
  option.parentId = kind.id
  if (optionPoints(chore, { ...option.get(), parent: kind }) !== worth) {
    option.points = worth
    option.followsPoints = false
  }
}

// Gives a new chore the kinds, and puts the options it was made with under them.
// newOptions: those options, just saved.
async function sortUnderKinds(chore, newOptions, transaction) {
  const options = await addKinds(chore, newOptions, transaction)
  const dishes = newOptions.filter((option) => option.kindKey === null)
  for (const dish of dishes) {
    moveUnder(chore, dish, kindForLabel(dish.label, options), options)
    await dish.save({ transaction })
  }
}

module.exports = {
  findOtherKind,
  hasKinds,
  isKind,
  kindForLabel,
  kindOf,
  moveUnder,
  sortUnderKinds,
}
