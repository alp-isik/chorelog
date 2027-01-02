// A person's account: making one, logging in, and changing the name, the password and the
// email, logging out everywhere, and deleting it.

const crypto = require('node:crypto')
const bcrypt = require('bcryptjs')
const { sequelize, User, Household, DayOff } = require('../models')
const AppError = require('../utils/AppError')
const { MIN_PASSWORD, MAX_PASSWORD_BYTES } = require('../utils/limits')
const { DELETED_MEMBER } = require('../utils/shownPerson')
const { generateToken } = require('../utils/token')
const { lockSelf } = require('./householdLocks')
const { leaveInTransaction } = require('./members')

// The work that one password hash takes. One step up doubles the time.
const HASH_COST = 10

// Login checks against it when the email has no account, so that answer takes as long as a
// wrong password. A faster one would tell which emails have an account.
const NO_ACCOUNT_HASH = bcrypt.hashSync('no account', HASH_COST)

// Stops the link that was mailed for a forgotten password (passwordReset.js).
const NO_RESET_LINK = { resetTokenHash: null, resetEndsAt: null }

function checkNewPassword(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD) {
    throw new AppError(400, `The password needs at least ${MIN_PASSWORD} characters.`)
  }
  if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) {
    throw new AppError(400, 'The password is too long. The limit is 72 bytes, about 72 letters.')
  }
}

// An array or an object as email would let one login try the password on several accounts.
function checkAreText(email, password) {
  if (typeof email !== 'string' || typeof password !== 'string') {
    throw new AppError(400, 'Email and password must be text.')
  }
}

// What a form for a new account sent, checked. Returns the columns of the person.
async function readNewAccount({ username, email, password }) {
  if (!username || !email || !password) {
    throw new AppError(400, 'Missing required fields.')
  }
  checkAreText(email, password)
  checkNewPassword(password)

  return { username, email, passwordHash: await bcrypt.hash(password, HASH_COST) }
}

// The new account is in no household yet. Returns { token, user }.
async function register(fields) {
  const user = await User.create(await readNewAccount(fields))

  return { token: generateToken(user), user }
}

// The user with the password hash, or null when no account has this email.
async function findByEmail(email) {
  const user = await User.scope('withPassword').findOne({ where: { email } })
  // MySQL also finds an email with other accents: only the same letters count. Else each
  // spelling would get its own 10 tries from loginLimit.
  if (user?.email.toLowerCase() !== email.toLowerCase()) {
    return null
  }
  return user.isActive ? user : null
}

// Returns { token, user }.
async function login({ email, password }) {
  if (!email || !password) {
    throw new AppError(400, 'Email and password required.')
  }
  checkAreText(email, password)

  const user = await findByEmail(email)
  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? NO_ACCOUNT_HASH)
  if (!user || !passwordMatches) {
    throw new AppError(401, 'Invalid credentials.')
  }

  return { token: generateToken(user), user }
}

async function getAccount(userId) {
  return User.findByPk(userId, {
    attributes: ['id', 'username', 'email', 'role', 'color', 'householdId'],
    include: [
      {
        model: Household,
        as: 'household',
        attributes: ['id', 'name', 'timeZone', 'pointsHidden', 'trialEndsAt'],
      },
    ],
  })
}

async function changeUsername(currentUser, username) {
  if (!username) {
    throw new AppError(400, 'Username is required.')
  }

  // Under a lock: a delete of the account at the same moment waits, and then takes the new
  // name away too.
  return sequelize.transaction(async (transaction) => {
    const user = await lockSelf(currentUser, transaction)
    user.username = username
    return user.save({ transaction })
  })
}

// The user with the password hash, if currentPassword is theirs. The row stays locked until
// the change is saved, so a second change at the same moment checks the new password.
async function lockWithPassword(userId, currentPassword, transaction) {
  if (typeof currentPassword !== 'string' || currentPassword === '') {
    throw new AppError(400, 'Your current password is required.')
  }

  const user = await User.scope('withPassword').findByPk(userId, { lock: true, transaction })
  // Deleted since verifyToken, by a request at the same moment.
  if (!user?.isActive) {
    throw new AppError(401, 'Invalid or expired token.')
  }
  const matches = await bcrypt.compare(currentPassword, user.passwordHash)
  if (!matches) {
    // Not a 401: the app logs out on that.
    throw new AppError(400, 'Your current password is wrong.')
  }
  return user
}

// For a user whose row is locked. Logs out every phone.
async function saveNewPassword(user, newPassword, transaction) {
  user.set({ ...NO_RESET_LINK, passwordHash: await bcrypt.hash(newPassword, HASH_COST) })
  user.tokenVersion += 1
  return user.save({ transaction })
}

// Returns a new token, so this phone stays logged in.
async function changePassword(currentUser, { currentPassword, newPassword }) {
  checkNewPassword(newPassword)

  const user = await sequelize.transaction(async (transaction) => {
    const user = await lockWithPassword(currentUser.id, currentPassword, transaction)
    return saveNewPassword(user, newPassword, transaction)
  })

  return generateToken(user)
}

async function logoutEverywhere(currentUser) {
  await User.increment('tokenVersion', { where: { id: currentUser.id } })
}

// Needs the password, so a phone left logged in can't be used to take over the account.
// Returns the new email.
async function changeEmail(currentUser, { email, currentPassword }) {
  if (typeof email !== 'string' || email.trim() === '') {
    throw new AppError(400, 'The new email is required.')
  }

  // The model checks that it is an email. The error handler answers 409 when another account
  // has it.
  const user = await sequelize.transaction(async (transaction) => {
    const user = await lockWithPassword(currentUser.id, currentPassword, transaction)
    user.set({ ...NO_RESET_LINK, email: email.trim() })
    return user.save({ transaction })
  })

  return user.email
}

// The .invalid domain can never get mail. With no random part, someone could take the address
// first, and the delete would fail on the unique email.
function deletedAccountEmail(userId) {
  const random = crypto.randomBytes(16).toString('hex')
  return `deleted-${userId}-${random}@deleted.invalid`
}

// Archives the account, as its logs need the row for their points. What says who it was is
// replaced, so the person can register again with the email.
async function deleteAccount(currentUser, { currentPassword, deletesHousehold }) {
  await sequelize.transaction(async (transaction) => {
    // The leave comes before the password check, as every change locks the household first. A
    // wrong password takes it back.
    if (currentUser.householdId) {
      await leaveInTransaction(currentUser, deletesHousehold, transaction)
    } else {
      const user = await lockSelf(currentUser, transaction)
      // A create or a join since verifyToken.
      if (user.householdId) {
        throw new AppError(409, 'Your household just changed. Try again.')
      }
    }

    const user = await lockWithPassword(currentUser.id, currentPassword, transaction)
    user.set({
      ...NO_RESET_LINK,
      isActive: false,
      email: deletedAccountEmail(user.id),
      username: DELETED_MEMBER,
      passwordHash: 'deleted', // no password matches it
    })
    await user.save({ transaction })
    // The logs stay for the others. The days off say something only about this person.
    await DayOff.destroy({ where: { userId: user.id }, transaction })
  })
}

module.exports = {
  checkNewPassword,
  saveNewPassword,
  findByEmail,
  readNewAccount,
  register,
  login,
  getAccount,
  changeUsername,
  changePassword,
  logoutEverywhere,
  changeEmail,
  deleteAccount,
}
