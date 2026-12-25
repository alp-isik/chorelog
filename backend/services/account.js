// A person's account: making one, logging in, and changing the name, the password and the
// email, logging out everywhere, and deleting it.

const crypto = require('node:crypto')
const bcrypt = require('bcryptjs')
const { sequelize, User, Group } = require('../models')
const AppError = require('../utils/AppError')
const { DELETED_MEMBER } = require('../utils/shownPerson')
const { generateToken } = require('../utils/token')
const { lockSelf } = require('./groupLocks')
const { leaveInTransaction } = require('./members')

// The work that one password hash takes. One step up doubles the time.
const HASH_COST = 10

// The hash of no one's password, made with the same cost as a real one.
// Login checks against it when the email has no account, so that answer
// takes as long as a wrong password. A faster answer would tell which
// emails have an account.
const NO_ACCOUNT_HASH = bcrypt.hashSync('no account', HASH_COST)

// Every new password, new email and delete takes away the link that was mailed for a forgotten
// password (passwordReset.js): it is of no use any more, or in the mailbox of an old address.
const NO_RESET_LINK = { resetTokenHash: null, resetEndsAt: null }

const MIN_PASSWORD = 8
// bcrypt reads only the first 72 bytes. A longer password would match
// every password that starts with the same 72 bytes.
const MAX_PASSWORD_BYTES = 72

function checkNewPassword(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD) {
    throw new AppError(400, `The password needs at least ${MIN_PASSWORD} characters.`)
  }
  if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) {
    throw new AppError(400, 'The password is too long. The limit is 72 bytes, about 72 letters.')
  }
}

const hashPassword = (password) => bcrypt.hash(password, HASH_COST)

// Text only. An array or an object as email would let one login try the password on
// several accounts.
function checkAreText(email, password) {
  if (typeof email !== 'string' || typeof password !== 'string') {
    throw new AppError(400, 'Email and password must be text.')
  }
}

// The new account is in no household yet. Returns { token, user }.
async function register({ username, email, password }) {
  if (!username || !email || !password) {
    throw new AppError(400, 'Missing required fields.')
  }
  checkAreText(email, password)
  checkNewPassword(password)

  const passwordHash = await hashPassword(password)
  const user = await User.create({ username, email, passwordHash })

  return { token: generateToken(user), user }
}

// MySQL also finds an email with other accents: "álp@..." for "alp@...". Only the
// same letters count, or each spelling would get its own 10 tries from loginLimit.
function isSameEmail(a, b) {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

// The user with the password hash, or null when no account has this email.
async function findByEmail(email) {
  const user = await User.scope('withPassword').findOne({ where: { email } })
  return user?.isActive && isSameEmail(user.email, email) ? user : null
}

// Returns { token, user }.
async function login({ email, password }) {
  if (!email || !password) {
    throw new AppError(400, 'Email and password required.')
  }
  checkAreText(email, password)

  const user = await findByEmail(email)

  // The password is checked also when the email has no account (see
  // NO_ACCOUNT_HASH). That check never lets anyone in.
  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? NO_ACCOUNT_HASH)
  if (!user || !passwordMatches) {
    throw new AppError(401, 'Invalid credentials.')
  }

  return { token: generateToken(user), user }
}

async function getAccount(userId) {
  return User.findByPk(userId, {
    attributes: ['id', 'username', 'email', 'role', 'color', 'groupId'],
    include: [{ model: Group, as: 'group', attributes: ['id', 'name', 'timeZone', 'trialEndsAt'] }],
  })
}

async function changeUsername(currentUser, username) {
  if (!username) {
    throw new AppError(400, 'Username is required.')
  }

  // Under a row lock: a delete of the account at the same moment waits, and then
  // takes the new name away too.
  return sequelize.transaction(async (transaction) => {
    const user = await lockSelf(currentUser, transaction)
    user.username = username
    return user.save({ transaction })
  })
}

// The user with the password hash, if currentPassword is theirs. The row stays locked
// until the change is saved. A wrong password is a 400, not a 401: the app logs out on
// a 401.
async function lockWithPassword(userId, currentPassword, transaction) {
  if (typeof currentPassword !== 'string' || currentPassword === '') {
    throw new AppError(400, 'Your current password is required.')
  }

  const user = await User.scope('withPassword').findByPk(userId, { lock: true, transaction })
  // Deleted after the token check, by a request at the same moment.
  if (!user?.isActive) {
    throw new AppError(401, 'Invalid or expired token.')
  }
  const matches = await bcrypt.compare(currentPassword, user.passwordHash)
  if (!matches) {
    throw new AppError(400, 'Your current password is wrong.')
  }
  return user
}

// Logs out every other phone: tokens made before the change stop working. Returns a new
// token, so this phone stays logged in.
async function changePassword(currentUser, { currentPassword, newPassword }) {
  checkNewPassword(newPassword)

  // Check and change under a row lock: a second change at the same moment
  // waits, then finds that its current password is no longer the right one.
  const user = await sequelize.transaction(async (transaction) => {
    const user = await lockWithPassword(currentUser.id, currentPassword, transaction)
    user.set({ ...NO_RESET_LINK, passwordHash: await hashPassword(newPassword) })
    user.tokenVersion += 1
    return user.save({ transaction })
  })

  return generateToken(user)
}

// Every token made before it stops working, this phone's too (see User.tokenVersion).
async function logoutEverywhere(currentUser) {
  await User.increment('tokenVersion', { where: { id: currentUser.id } })
}

// Needs the current password, so a phone left logged in can't be used to
// take over the account. Returns the new email.
async function changeEmail(currentUser, { email, currentPassword }) {
  if (typeof email !== 'string' || email.trim() === '') {
    throw new AppError(400, 'The new email is required.')
  }

  // Under a row lock, like changePassword. The model checks that it is an email, and
  // the error handler answers 409 when another account has it.
  const user = await sequelize.transaction(async (transaction) => {
    const user = await lockWithPassword(currentUser.id, currentPassword, transaction)
    user.set({ ...NO_RESET_LINK, email: email.trim() })
    return user.save({ transaction })
  })

  return user.email
}

// The email a deleted account gets: deleted-<id>-<random>@deleted.invalid.
// The .invalid domain can never get mail. The random part is made at the
// delete, so no one can take the address first: a taken address would make
// the delete fail on the unique email.
function deletedAccountEmail(userId) {
  const random = crypto.randomBytes(16).toString('hex')
  return `deleted-${userId}-${random}@deleted.invalid`
}

// The account is archived, not deleted: its logs keep their points in the
// household, under the name "Deleted member", and the token stops working.
// It leaves the household first, by the rules of a leave, so an owner with
// others must hand it over first.
async function deleteAccount(currentUser, { currentPassword, deletesHousehold }) {
  // The leave, the password check and the archive together: all happen, or
  // none, so a wrong password undoes the leave. The password is checked
  // after the household lock, in the lock order of every household change.
  await sequelize.transaction(async (transaction) => {
    if (currentUser.groupId) {
      await leaveInTransaction(currentUser, deletesHousehold, transaction)
    } else {
      // A create or join may have put the user in a household since
      // verifyToken. Under the lock, that shows.
      const user = await lockSelf(currentUser, transaction)
      if (user.groupId) {
        throw new AppError(409, 'Your household just changed. Try again.')
      }
    }

    await lockWithPassword(currentUser.id, currentPassword, transaction)
    // The email, the name and the password are replaced, so they are no longer
    // stored, and the person can register again with the email.
    await User.update(
      {
        isActive: false,
        email: deletedAccountEmail(currentUser.id),
        username: DELETED_MEMBER,
        passwordHash: 'deleted', // no password matches it
        ...NO_RESET_LINK,
      },
      { where: { id: currentUser.id }, transaction },
    )
  })
}

module.exports = {
  NO_RESET_LINK,
  checkNewPassword,
  hashPassword,
  findByEmail,
  register,
  login,
  getAccount,
  changeUsername,
  changePassword,
  logoutEverywhere,
  changeEmail,
  deleteAccount,
}
