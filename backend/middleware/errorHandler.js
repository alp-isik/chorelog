const { ConnectionError, DatabaseError, ForeignKeyConstraintError } = require('sequelize')
const AppError = require('../utils/AppError')

// Clear text for "that already exists" errors, by the unique index that was hit.
const DUPLICATE_MESSAGES = {
  users_email: 'That email is already registered.',
  categories_group_name: 'A category with that name already exists.',
  // Only when two new random codes are the same at the same moment.
  groups_invite_code: 'Making an invite code failed. Try again.',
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
// MySQL closed it, or the network reset it.
const CONNECTION_LOST_CODES = ['PROTOCOL_CONNECTION_LOST', 'ECONNRESET']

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
  // 400 for a URL that can't be decoded, like /api/tasks/%
  if (error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ error: error.message })
  }

  if (error.name === 'SequelizeUniqueConstraintError') {
    // MySQL reports the index as "table.index_name"
    const index = Object.keys(error.fields)[0].split('.').pop()
    return res.status(409).json({
      error: DUPLICATE_MESSAGES[index] || 'That value already exists.',
    })
  }

  // error.message starts with "Validation error:". The app shows the
  // text as it is, so send one message per field. Sequelize's own checks
  // ("username cannot be an array or an object") have the origin "CORE", and
  // fail with a TypeError on a value that has no text, like { toString: 1 }:
  // a message from the field's own rule wins over them.
  if (error.name === 'SequelizeValidationError') {
    const messageOfField = new Map()
    for (const item of error.errors) {
      const isOwnRule = item.origin !== 'CORE' && !(item.original instanceof TypeError)
      if (!isOwnRule && messageOfField.has(item.path)) {
        continue
      }
      messageOfField.set(item.path, item.message)
    }
    return res.status(400).json({ error: [...messageOfField.values()].join(' ') })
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
  // refused, timed out, host not found. A connection that breaks in the
  // middle of a query comes as a DatabaseError with one of these codes.
  const connectionLost =
    error instanceof DatabaseError && CONNECTION_LOST_CODES.includes(error.parent?.code)
  if (error instanceof ConnectionError || connectionLost) {
    console.error(error.message)
    return res.status(503).json({ error: 'The database is not available. Try again later.' })
  }

  // A database error also holds the values of its query, like an email or a password hash:
  // only its text and its place in the code go to the log.
  console.error(error instanceof DatabaseError ? error.stack : error)
  res.status(500).json({ error: 'Something went wrong.' })
}

module.exports = errorHandler
