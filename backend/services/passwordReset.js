// "Forgot your password?": a link by mail, that sets a new password once and within 30 minutes.
//
// The link holds a random token, and the database only its hash. So who reads the database can't
// use it. An account has one link at a time: a new one takes the place of the old one.

const { createHash, randomBytes } = require('node:crypto')
const { sequelize, User } = require('../models')
const AppError = require('../utils/AppError')
const { canSendMail, sendMail } = require('../utils/mail')
const { generateToken } = require('../utils/token')
const { NO_RESET_LINK, checkNewPassword, findByEmail, hashPassword } = require('./account')
const { isTrialPerson } = require('./trial')

const LINK_MINUTES = 30
// The app next to the API on a PC. A host sets its own address: one taken from the request could be
// made up, and then the mail would send the token to another site.
const APP_URL = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')

// A plain hash is enough: nobody can guess 32 random bytes, as they can a password.
const hashOf = (token) => createHash('sha256').update(token).digest('hex')

// No name in it: anybody can make an account with the email of someone else, and a name can be a
// text for that person.
const mailText = (link) => `Someone asked for a new password for your ChoreLog account.

Was it you? Open this link and pick one:
${link}

The link works once, for ${LINK_MINUTES} minutes. After it, every other phone is logged out.

Was it not you? Then do nothing. Your password stays as it is.
`

// Before the answer. What it checks is the same for every email, with an account or not.
function checkRequest(email) {
  if (typeof email !== 'string' || email.trim() === '') {
    throw new AppError(400, 'Your email is required.')
  }
  if (!canSendMail) {
    throw new AppError(503, "ChoreLog can't send mails right now. Try again later.")
  }
}

async function sendResetLink(email) {
  const user = await findByEmail(email.trim())
  if (!user || isTrialPerson(user)) {
    return
  }

  const token = randomBytes(32).toString('base64url')
  const [changed] = await User.update(
    { resetTokenHash: hashOf(token), resetEndsAt: new Date(Date.now() + LINK_MINUTES * 60_000) },
    // Also by the email: the person can change it at this moment, and the old one gets no link.
    { where: { id: user.id, email: user.email, isActive: true } },
  )
  if (changed === 0) {
    return
  }

  await sendMail({
    to: user.email,
    subject: 'A new password for ChoreLog',
    // After the #, so it is never part of a request: no log on the way can hold it.
    text: mailText(`${APP_URL}/new-password#${token}`),
  })
}

const isGood = (user, tokenHash) =>
  Boolean(user?.isActive && user.resetTokenHash === tokenHash && user.resetEndsAt > new Date())

// 410: the app shows the way to a new link.
async function findByLink(token) {
  const tokenHash = hashOf(typeof token === 'string' ? token : '')
  const user = await User.scope('withPassword').findOne({ where: { resetTokenHash: tokenHash } })
  if (!isGood(user, tokenHash)) {
    throw new AppError(410, 'This link was used already, or it is too old.')
  }
  return { id: user.id, tokenHash }
}

// Logs out every phone, and returns { token, user } for this one.
async function resetPassword({ token, newPassword }) {
  checkNewPassword(newPassword)
  const { id, tokenHash } = await findByLink(token)

  // The same link twice at the same moment: the second one waits here, and finds it used.
  const user = await sequelize.transaction(async (transaction) => {
    const user = await User.scope('withPassword').findByPk(id, { lock: true, transaction })
    if (!isGood(user, tokenHash)) {
      throw new AppError(410, 'This link was used already, or it is too old.')
    }
    user.set({ ...NO_RESET_LINK, passwordHash: await hashPassword(newPassword) })
    user.tokenVersion += 1
    return user.save({ transaction })
  })

  return { token: generateToken(user), user }
}

module.exports = { checkRequest, sendResetLink, findByLink, resetPassword }
