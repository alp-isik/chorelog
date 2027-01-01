const AppError = require('./AppError')

// The largest number a MySQL INT column can hold.
const MAX_INT = 2147483647

// Reads a whole number from a number (12) or a text of digits ("12").
// Text is accepted because URLs and HTML forms send numbers as text.
// Returns null for anything else, for example "4abc", "1.5", "", true or [4], and for a number
// too big to be exact: a long enough text of digits gives Infinity, which MySQL reads as a column.
function toWholeNumber(value) {
  const isDigits = typeof value === 'string' && /^-?[0-9]+$/.test(value)
  const number = isDigits ? Number(value) : value
  return Number.isSafeInteger(number) ? number : null
}

// Ids arrive as text from the URL or the body. Only a whole number from 1
// to MAX_INT is a valid id. "4abc" is refused: MySQL would read it as 4.
function parseId(value) {
  const id = toWholeNumber(value)

  if (id === null || id < 1 || id > MAX_INT) {
    throw new AppError(400, 'Invalid id.')
  }

  return id
}

module.exports = { toWholeNumber, parseId }
