// Column rules that more than one model uses, so the same input gets the
// same check and the same message everywhere.
const { DataTypes } = require('sequelize')
const { toWholeNumber } = require('../utils/wholeNumber')

// The most points a chore or an option can be worth, to keep the points
// fair between chores.
const MAX_POINTS = 100

// A name: text, spaces around it removed, not blank, and not too long.
// For households, categories, chores, options and usernames.
function nameField(column, label, maxLength) {
  return {
    type: DataTypes.STRING,
    allowNull: false,
    set(value) {
      // Trimmed before the checks run, so "   " counts as blank.
      this.setDataValue(column, typeof value === 'string' ? value.trim() : value)
    },
    // One check, so a wrong name gets one message.
    validate: {
      notNull: { msg: `${label} is required.` },
      isName(value) {
        if (typeof value !== 'string') {
          throw new Error(`${label} must be text.`)
        }
        if (value === '') {
          throw new Error(`${label} can't be blank.`)
        }
        if (value.length > maxLength) {
          throw new Error(`${label} can be at most ${maxLength} characters.`)
        }
      },
    },
  }
}

// Points: a whole number from 0 to MAX_POINTS.
// Not isInt: it turns [5] into "5" and lets a list through.
function pointsField(label) {
  return {
    type: DataTypes.INTEGER,
    allowNull: false,
    validate: {
      notNull: { msg: `${label} is required.` },
      isPoints(value) {
        const points = toWholeNumber(value)
        if (points === null || points < 0 || points > MAX_POINTS) {
          throw new Error(`${label} must be a whole number from 0 to ${MAX_POINTS}.`)
        }
      },
    },
  }
}

// The random id the app sends with a new log or chore (requestId). When the
// answer gets lost, the app sends the same id again, and a unique index on
// the person and this id keeps the second try from saving it twice. Null
// for a client that sends none.
function requestIdField() {
  return {
    type: DataTypes.STRING(64),
    allowNull: true,
    validate: {
      isRequestId(value) {
        if (value === null || value === undefined) {
          return
        }
        if (typeof value !== 'string' || !/^[\w-]{8,64}$/.test(value)) {
          throw new Error('requestId must be 8 to 64 letters, digits, - or _.')
        }
      },
    },
  }
}

// Only the API needs it: no answer holds it.
const hideRequestId = { attributes: { exclude: ['requestId'] } }

module.exports = { nameField, pointsField, requestIdField, hideRequestId }
