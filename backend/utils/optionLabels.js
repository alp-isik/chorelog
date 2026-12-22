// Two options of one chore can't have the same name. Names are compared
// trimmed and without case, so "Push" and " push " are the same.
const AppError = require('./AppError')

// A fixed list without names could never be logged.
const LIST_NEEDS_A_NAME = 'The list needs at least one name, unless everyone can add to it.'

function isSameLabel(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') {
    return false
  }
  // A blank name gets its own message from the model.
  if (a.trim() === '') {
    return false
  }
  if (a.trim().toLowerCase() === b.trim().toLowerCase()) {
    return true
  }
  return false
}

// Throws a 400 when label is the name of one of otherOptions
// ([{ label, isActive }]). An option with no isActive is a new one.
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
  throw new AppError(400, `"${label.trim()}" is on the list already.`)
}

module.exports = { isSameLabel, checkLabelIsFree, LIST_NEEDS_A_NAME }
