const { rateLimit, ipKeyGenerator } = require('express-rate-limit')

// Limits count requests per key: the IP address, or the person for the
// guess limits. Over the limit, the client gets 429.

const ONE_MINUTE = 60 * 1000
const FIFTEEN_MINUTES = 15 * ONE_MINUTE
const ONE_HOUR = 60 * ONE_MINUTE
const ONE_DAY = 24 * ONE_HOUR

// Only the tests turn the limits off (tests/setup/testEnv.js): they register
// hundreds of users from one address.
const skip = () => process.env.RATE_LIMITS === 'off'

// Stops password and invite code guessing: 10 failed tries in 15 minutes by
// default. Only failed tries count. Each route has its own counter. After a
// login it is per person, not per address: a household shares one address, so
// a kid who guesses invite codes must not lock out the rest of the home.
function guessLimit(keyGenerator, limit = 10) {
  return rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit,
    skipSuccessfulRequests: true,
    skip,
    keyGenerator,
    message: { error: 'Too many wrong tries. Wait 15 minutes and try again.' },
  })
}

// In lower case because MySQL finds the account in any case.
function perEmail(req) {
  const email = typeof req.body.email === 'string' ? req.body.email : ''
  return email.trim().toLowerCase()
}

// Login has no user yet: count per address and email.
function perAddressAndEmail(req) {
  return `${ipKeyGenerator(req.ip)}:${perEmail(req)}`
}

// The guess routes that need a login count per user.
function perUser(req) {
  return `user:${req.user.id}`
}

function perAddress(req) {
  return ipKeyGenerator(req.ip)
}

const loginLimit = guessLimit(perAddressAndEmail)
// The one limit per address: it stops one address from trying a few
// passwords on many emails. Looser than the limit per email, so a
// household's own typing mistakes don't reach it.
const loginAddressLimit = guessLimit(perAddress, 50)
const joinLimit = guessLimit(perUser)
// The name behind an invite code needs no login, so it counts per address, with
// the same 10 wrong codes as a join. A home that reaches it can still join.
const inviteLimit = guessLimit(perAddress)
const passwordLimit = guessLimit(perUser)
const emailLimit = guessLimit(perUser)
const deleteLimit = guessLimit(perUser)

// Tries of a link from a mail.
const resetLinkLimit = guessLimit(perAddress)

// Mails for a forgotten password: nobody can fill the mailbox of someone else, from one address or
// from many. The limit per email counts for an email with no account too, so it tells nothing.
const resetMailAddressLimit = rateLimit({
  windowMs: ONE_HOUR,
  limit: 10,
  skipFailedRequests: true,
  skip,
  message: { error: 'You asked for too many links. Wait an hour and try again.' },
})
const resetMailLimit = rateLimit({
  windowMs: ONE_HOUR,
  limit: 3,
  skipFailedRequests: true,
  skip,
  keyGenerator: perEmail,
  message: {
    error:
      'Three links were asked for this email already. Look in the inbox and in the spam, or wait an hour.',
  },
})

// Stops one address from making accounts in bulk.
const signupLimit = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: 10,
  skip,
  message: { error: 'Too many new accounts. Wait 15 minutes and try again.' },
})

// A trial stays a day, so this is also the most that one address has at the same time. One that
// could not start does not count.
const trialLimit = rateLimit({
  windowMs: ONE_DAY,
  limit: 10,
  skipFailedRequests: true,
  skip,
  message: { error: 'You opened 10 trials today. Make an account, or come back tomorrow.' },
})

// Everything else. A tap on "Log" sends about 4 requests, so 300 a minute
// is far above what a household does.
const apiLimit = rateLimit({
  windowMs: ONE_MINUTE,
  limit: 300,
  skip,
  message: { error: 'Too many requests. Wait a minute and try again.' },
})

module.exports = {
  loginLimit,
  loginAddressLimit,
  joinLimit,
  inviteLimit,
  passwordLimit,
  emailLimit,
  deleteLimit,
  resetLinkLimit,
  resetMailAddressLimit,
  resetMailLimit,
  signupLimit,
  trialLimit,
  apiLimit,
}
