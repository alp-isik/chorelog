// Two options of one chore can't have the same name. Names are compared
// as they are saved and without case, so "Push" and " push " are the same.
const AppError = require('./AppError')
const { cleanName } = require('./names')

// A fixed list without names could never be logged.
const LIST_NEEDS_A_NAME = 'The list needs at least one name, unless everyone can add to it.'

// What two equal names have in common, or null for a label that is not text or blank: the
// model has its own message for those.
function labelKey(label) {
  if (typeof label !== 'string') {
    return null
  }
  return cleanName(label).toLowerCase() || null
}

function isSameLabel(a, b) {
  const key = labelKey(a)
  return key !== null && key === labelKey(b)
}

function onListAlready(label) {
  return new AppError(400, `"${cleanName(label)}" is on the list already.`)
}

// Throws a 400 when two of the labels of a new list are the same name.
function checkLabelsDiffer(labels) {
  const seen = new Set()
  for (const label of labels) {
    const key = labelKey(label)
    if (key !== null && seen.has(key)) {
      throw onListAlready(label)
    }
    seen.add(key)
  }
}

// Throws a 400 when label is the name of one of otherOptions
// ([{ label, isActive }]).
function checkLabelIsFree(label, otherOptions) {
  const clash = otherOptions.find((option) => isSameLabel(label, option.label))
  if (!clash) {
    return
  }

  if (clash.isActive === false) {
    throw new AppError(
      400,
      `"${clash.label}" was removed from this list. Add it again to get it back.`,
    )
  }
  throw onListAlready(label)
}

module.exports = { isSameLabel, checkLabelIsFree, checkLabelsDiffer, LIST_NEEDS_A_NAME }
