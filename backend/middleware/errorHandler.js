const {
  ConnectionError,
  DatabaseError,
  ForeignKeyConstraintError,
  UniqueConstraintError,
  ValidationError,
} = require('sequelize')
const AppError = require('../utils/AppError')

// Clear text for "that already exists" errors, by the unique index that was hit.
const DUPLICATE_MESSAGES = {
  users_email: 'That email is already registered.',
  categories_household_name: 'A category with that name already exists.',
  // Only when two new random codes are the same at the same moment.
  households_invite_code: 'Making an invite code failed. Try again.',
}

// Clear text for values that MySQL refuses, by MySQL's error code. The
// services and models check the input first; this is the safety net.
const BAD_VALUE_MESSAGES = {
  ER_DATA_TOO_LONG: 'A text value is too long.',
  ER_WARN_DATA_OUT_OF_RANGE: 'A number is too big or too small.',
  ER_TRUNCATED_WRONG_VALUE_FOR_FIELD: 'A value has the wrong type.',
  ER_TRUNCATED_WRONG_VALUE: 'A value has the wrong type.',
}

// Codes for a database connection that breaks in the middle of a query:
// MySQL closed it, the network reset it, or MySQL shuts down.
const CONNECTION_LOST_CODES = ['PROTOCOL_CONNECTION_LOST', 'ECONNRESET', 'ER_SERVER_SHUTDOWN']

// Sequelize gives these as a DatabaseError, not as a ConnectionError. A query on a connection that
// is closed already gets an error of mysql2 with no code: it is only marked as fatal.
function isConnectionLost(error) {
  if (!(error instanceof DatabaseError) || !error.parent) {
    return false
  }
  const { code, fatal } = error.parent
  return code ? CONNECTION_LOST_CODES.includes(code) : fatal === true
}

// One message per field, as the app shows the text as it is. Sequelize's own checks
// ("username cannot be an array or an object") have the origin "CORE", and fail with a
// TypeError on a value that has no text, like { toString: 1 }: a message from the field's own
// rule wins over them.
function validationText(error) {
  const messageOfField = new Map()
  for (const item of error.errors) {
    const isOwnRule = item.origin !== 'CORE' && !(item.original instanceof TypeError)
    if (isOwnRule || !messageOfField.has(item.path)) {
      messageOfField.set(item.path, item.message)
    }
  }
  return [...messageOfField.values()].join(' ')
}

// Runs when any route throws. Express 5 sends errors from async
// handlers here automatically, so controllers don't need try/catch.
// Express knows an error handler by its 4 parameters, so _next must stay.
function errorHandler(error, req, res, _next) {
  if (error instanceof AppError) {
    return res.status(error.status).json({ error: error.message })
  }

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body is not valid JSON.' })
  }

  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large. The limit is 100 KB.' })
  }

  // Other request errors from Express and its body parser, for example
  // 400 for a URL that can't be decoded, like /api/chores/%
  if (error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ error: error.message })
  }

  // Before ValidationError: Sequelize counts this one as one of those.
  if (error instanceof UniqueConstraintError) {
    // MySQL reports the index as "table.index_name"
    const index = Object.keys(error.fields)[0].split('.').pop()
    return res.status(409).json({
      error: DUPLICATE_MESSAGES[index] || 'That value already exists.',
    })
  }

  if (error instanceof ValidationError) {
    return res.status(400).json({ error: validationText(error) })
  }

  // An id that points to a row that does not exist, for example a categoryId.
  if (error instanceof ForeignKeyConstraintError) {
    return res
      .status(400)
      .json({ error: 'A linked item (for example the category) does not exist.' })
  }

  if (error instanceof DatabaseError && BAD_VALUE_MESSAGES[error.parent?.code]) {
    return res.status(400).json({ error: BAD_VALUE_MESSAGES[error.parent.code] })
  }

  // ConnectionError covers every "can't reach the database" error:
  // refused, timed out, host not found. Its text can be empty, as for a
  // database on localhost, so the code goes to the log too.
  if (error instanceof ConnectionError || isConnectionLost(error)) {
    console.error(error.name, error.parent?.code ?? '(no code)', error.message)
    return res.status(503).json({ error: 'The database is not available. Try again later.' })
  }

  // A database error also holds the values of its query, like an email or a password hash, and
  // its text can repeat one. So only MySQL's code and the place in our code go to the log: the
  // stack of Sequelize has no text.
  if (error instanceof DatabaseError) {
    console.error(error.parent?.code ?? '(no code)', error.stack)
  } else {
    console.error(error)
  }
  res.status(500).json({ error: 'Something went wrong.' })
}

module.exports = errorHandler
