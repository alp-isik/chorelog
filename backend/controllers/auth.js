const crypto = require('node:crypto')
const bcrypt = require('bcryptjs')
const { sequelize, User, Group } = require('../models')
const { generateToken } = require('../utils/token')
const AppError = require('../utils/AppError')
const { DELETED_MEMBER } = require('../utils/deletedMember')
const { lockSelf } = require('../services/groupLocks')
const { leaveInTransaction } = require('../services/members')

// The work that one password hash takes. One step up doubles the time.
const HASH_COST = 10

// The hash of no one's password, made with the same cost as a real one.
// Login checks against it when the email has no account, so that answer
// takes as long as a wrong password. A faster answer would tell which
// emails have an account.
const NO_ACCOUNT_HASH = bcrypt.hashSync('no account', HASH_COST)

const MIN_PASSWORD = 8
// bcrypt reads only the first 72 bytes. A longer password would match
// every password that starts with the same 72 bytes.
const MAX_PASSWORD_BYTES = 72

// The problem with a new password, or null if it is fine.
function passwordProblem(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD) {
    return `The password needs at least ${MIN_PASSWORD} characters.`
  }
  if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) {
    return 'The password is too long. The limit is 72 bytes, about 72 letters.'
  }
  return null
}

function userSummary(user) {
  return {
    id: user.id,
    username: user.username,
    role: user.role,
    groupId: user.groupId ?? null,
  }
}

// The email a deleted account gets: deleted-<id>-<random>@deleted.invalid.
// The .invalid domain can never get mail. The random part is made at the
// delete, so no one can take the address first: a taken address would make
// the delete fail on the unique email.
function deletedAccountEmail(userId) {
  const random = crypto.randomBytes(16).toString('hex')
  return `deleted-${userId}-${random}@deleted.invalid`
}

// POST /api/auth/register
// The new account is in no household yet. The next step is to create
// one (POST /api/group) or to join one with a code (POST /api/group/join).
async function register(req, res) {
  const { username, email, password } = req.body

  if (!username || !email || !password) {
    return res.status(400).json({ error: 'Missing required fields.' })
  }

  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Email and password must be text.' })
  }

  const problem = passwordProblem(password)
  if (problem) {
    return res.status(400).json({ error: problem })
  }

  const passwordHash = await bcrypt.hash(password, HASH_COST)

  const user = await User.create({ username, email, passwordHash })

  res.status(201).json({
    token: generateToken(user),
    user: userSummary(user),
  })
}

// MySQL also finds an email with other accents: "álp@..." for "alp@...". Only the
// same letters count, or each spelling would get its own 10 tries from loginLimit.
function isSameEmail(a, b) {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

// POST /api/auth/login
async function login(req, res) {
  const { email, password } = req.body

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required.' })
  }

  // Text only. An array or an object as email would let one request
  // try the password on several accounts.
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Email and password must be text.' })
  }

  const user = await User.scope('withPassword').findOne({ where: { email } })
  const hasAccount = Boolean(user && user.isActive && isSameEmail(user.email, email))

  // The password is checked also when the email has no account (see
  // NO_ACCOUNT_HASH). That check never lets anyone in.
  let passwordHash = NO_ACCOUNT_HASH
  if (hasAccount) {
    passwordHash = user.passwordHash
  }
  const passwordMatches = await bcrypt.compare(password, passwordHash)

  if (!hasAccount || !passwordMatches) {
    return res.status(401).json({ error: 'Invalid credentials.' })
  }

  res.json({
    token: generateToken(user),
    user: userSummary(user),
  })
}

// GET /api/auth/me
async function getMe(req, res) {
  const user = await User.findByPk(req.user.id, {
    attributes: ['id', 'username', 'email', 'role', 'color', 'groupId'],
    include: [{ model: Group, as: 'group', attributes: ['id', 'name', 'timeZone'] }],
  })

  if (!user) {
    return res.status(404).json({ error: 'User not found.' })
  }

  res.json({ user })
}

// PATCH /api/auth/me
async function updateMe(req, res) {
  const { username } = req.body

  if (!username) {
    return res.status(400).json({ error: 'Username is required.' })
  }

  // Under a row lock: a delete of the account at the same moment waits, and then
  // takes the new name away too.
  const user = await sequelize.transaction(async (transaction) => {
    const user = await lockSelf(req.user, transaction)
    user.username = username
    return user.save({ transaction })
  })

  res.json({ user: userSummary(user) })
}

// The user with the password hash, if currentPassword is theirs. A wrong
// password is a 400, not a 401: the app logs out on a 401. In a
// transaction, the row stays locked until the change is saved.
async function userWithPassword(userId, currentPassword, transaction) {
  if (typeof currentPassword !== 'string' || currentPassword === '') {
    throw new AppError(400, 'Your current password is required.')
  }

  const user = await User.scope('withPassword').findByPk(userId, {
    lock: true,
    transaction,
  })
  // Deleted after the token check, by a request at the same moment.
  if (!user.isActive) {
    throw new AppError(401, 'Invalid or expired token.')
  }
  const matches = await bcrypt.compare(currentPassword, user.passwordHash)
  if (!matches) {
    throw new AppError(400, 'Your current password is wrong.')
  }
  return user
}

// PATCH /api/auth/password
// Logs out every other phone: tokens made before the change stop working.
// This phone gets a new token, so it stays logged in.
async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body

  const problem = passwordProblem(newPassword)
  if (problem) {
    return res.status(400).json({ error: problem })
  }

  // Check and change under a row lock: a second change at the same moment
  // waits, then finds that its current password is no longer the right one.
  const user = await sequelize.transaction(async (transaction) => {
    const user = await userWithPassword(req.user.id, currentPassword, transaction)
    user.passwordHash = await bcrypt.hash(newPassword, HASH_COST)
    user.tokenVersion += 1
    await user.save({ transaction })
    return user
  })

  res.json({ message: 'Password changed.', token: generateToken(user) })
}

// POST /api/auth/logout-everywhere
// Logs out every phone, this one too: tokens made before it stop working
// (see User.tokenVersion). No new token is sent back.
async function logoutEverywhere(req, res) {
  await User.increment('tokenVersion', { where: { id: req.user.id } })

  res.status(204).end()
}

// PATCH /api/auth/email
// Needs the current password, so a phone left logged in can't be used to
// take over the account.
async function changeEmail(req, res) {
  const { email, currentPassword } = req.body

  if (typeof email !== 'string' || email.trim() === '') {
    return res.status(400).json({ error: 'The new email is required.' })
  }

  // Check and change under a row lock, like changePassword: a password
  // change at the same moment waits, then this check sees the new password.
  // The model checks that it is an email, and the error handler answers
  // 409 when another account has it.
  const user = await sequelize.transaction(async (transaction) => {
    const user = await userWithPassword(req.user.id, currentPassword, transaction)
    user.email = email.trim()
    await user.save({ transaction })
    return user
  })

  res.json({ email: user.email })
}

// DELETE /api/auth/me
// The account is archived, not deleted: its logs keep their points in the
// household, under the name "Deleted member", and the token stops working.
// It leaves the household first, by the rules of a leave, so an owner with
// others must hand it over first.
async function deleteMe(req, res) {
  const { currentPassword } = req.body

  // The leave, the password check and the archive together: all happen, or
  // none, so a wrong password undoes the leave. The password is checked
  // after the household lock, in the lock order of every household change.
  await sequelize.transaction(async (transaction) => {
    if (req.user.groupId) {
      await leaveInTransaction(req.user, transaction)
    } else {
      // A create or join may have put the user in a household since
      // verifyToken. Under the lock, that shows.
      const user = await lockSelf(req.user, transaction)
      if (user.groupId) {
        throw new AppError(409, 'Your household just changed. Try again.')
      }
    }
    await userWithPassword(req.user.id, currentPassword, transaction)
    // The email and the name are replaced, so they are no longer stored,
    // and the person can register again with the email.
    await User.update(
      {
        isActive: false,
        email: deletedAccountEmail(req.user.id),
        username: DELETED_MEMBER,
      },
      { where: { id: req.user.id }, transaction },
    )
  })

  res.status(204).end()
}

module.exports = {
  register,
  login,
  getMe,
  updateMe,
  changePassword,
  logoutEverywhere,
  changeEmail,
  deleteMe,
}
