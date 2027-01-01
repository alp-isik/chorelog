const { randomUUID } = require('node:crypto')
const jwt = require('jsonwebtoken')

const DAY = 24 * 60 * 60 // in seconds, like the times in a token

// How long a login lasts without the app: longer than a long holiday, and the login on a phone that
// is lost still ends. The privacy page says it too.
const LOGIN_LENGTH = 60 * DAY
const RENEW_AFTER = DAY

const now = () => Math.floor(Date.now() / 1000)

// No role and no household in it: verifyToken reads them from the database on each request. The
// version ends old logins (User.tokenVersion). The loginId is the same in each renewed token of one
// login, so a log out counts for all of them (loginCookie.js).
function sign(claims, exp) {
  return jwt.sign({ ...claims, exp }, process.env.JWT_SECRET)
}

// trialEndsAt: only for a trial, whose login ends with it.
function generateToken(user, { trialEndsAt = null } = {}) {
  const claims = { id: user.id, ver: user.tokenVersion, loginId: randomUUID() }
  if (trialEndsAt) {
    return sign({ ...claims, isTrial: true }, Math.floor(trialEndsAt / 1000))
  }
  return sign(claims, now() + LOGIN_LENGTH)
}

// What a token says, or null when it is made up or too old.
function readToken(token) {
  try {
    return jwt.verify(token, process.env.JWT_SECRET)
  } catch {
    return null
  }
}

// login: from readToken.
function isTimeToRenew(login) {
  return !login.isTrial && now() - login.iat > RENEW_AFTER
}

// With the version of the old token, not a fresh one from the database: a "Log out everywhere" at
// the same moment ends this one too. A login from before the loginId gets one here.
function renewToken({ id, ver, loginId = randomUUID() }) {
  return sign({ id, ver, loginId }, now() + LOGIN_LENGTH)
}

module.exports = { LOGIN_LENGTH, generateToken, readToken, isTimeToRenew, renewToken }
