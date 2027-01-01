// "Forgot your password?": a link by mail, that sets a new password once and within 30 minutes.
// The link holds a random token, and the database only its hash. An account has one link at a
// time: a new one takes the place of the old one.

const { createHash, randomBytes } = require('node:crypto')
const { APP_URL } = require('../config/appAddress')
const { sequelize, User } = require('../models')
const AppError = require('../utils/AppError')
const { canSendMail, sendMail } = require('../utils/mail')
const { generateToken } = require('../utils/token')
const { checkNewPassword, findByEmail, saveNewPassword } = require('./account')
const { isTrialPerson } = require('./trial')

const LINK_MINUTES = 30

// No bcrypt, as for a password: nobody can guess 32 random bytes.
const hashOf = (token) => createHash('sha256').update(token).digest('hex')

// No name in it: anybody can make an account with the email of someone else, and write a message to
// them in the name.
const mailText = (link) => `Someone asked for a new password for your ChoreLog account.

Was it you? Open this link and pick one:
${link}

The link works once, for ${LINK_MINUTES} minutes. After it, every other phone is logged out.

Was it not you? Then do nothing. Your password stays as it is.
`

// Runs before the answer, so it may say nothing about an account.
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
    // Also by the email: when the person changes it at this moment, the old one gets no link.
    { where: { id: user.id, email: user.email, isActive: true } },
  )
  if (changed === 0) {
    return
  }

  await sendMail({
    to: user.email,
    subject: 'A new password for ChoreLog',
    // APP_URL, never the address of the request: that can be made up, and then the mail would send
    // the token to another site. After the #: a browser never sends that part, so it is in no log.
    text: mailText(`${APP_URL}/new-password#${token}`),
  })
}

// 410: the app shows the way to a new link.
function checkLink(user, tokenHash) {
  const isCurrent = user?.isActive && user.resetTokenHash === tokenHash
  if (!isCurrent || user.resetEndsAt <= new Date()) {
    throw new AppError(410, 'This link was used already, or it is too old.')
  }
}

// The user with the token's hash, if the link still works.
async function findByLink(token) {
  const tokenHash = hashOf(typeof token === 'string' ? token : '')
  const user = await User.scope('withPassword').findOne({ where: { resetTokenHash: tokenHash } })
  checkLink(user, tokenHash)
  return user
}

// Logs out every phone, and returns { token, user } for this one.
async function resetPassword({ token, newPassword }) {
  checkNewPassword(newPassword)
  const found = await findByLink(token)

  const user = await sequelize.transaction(async (transaction) => {
    const user = await User.scope('withPassword').findByPk(found.id, { lock: true, transaction })
    // Again under the lock: the same link twice at the same moment works once.
    checkLink(user, found.resetTokenHash)
    return saveNewPassword(user, newPassword, transaction)
  })

  return { token: generateToken(user), user }
}

module.exports = { checkRequest, sendResetLink, findByLink, resetPassword }
