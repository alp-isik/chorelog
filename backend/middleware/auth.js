const { User, Household } = require('../models')
const { isLoggedOut, readLoginCookie, setLoginCookie } = require('../utils/loginCookie')
const {
  isAdminRole,
  ADMIN_ONLY,
  OWNER_ONLY,
  NOT_A_TRIAL,
  NOT_IN_A_TRIAL,
} = require('../utils/roles')
const { isTimeToRenew, readToken, renewToken } = require('../utils/token')

// The person of a login (from readToken), or null when it is not good any more.
async function findPerson(req, login) {
  if (login === null || isLoggedOut(req, login)) {
    return null
  }

  // Read from the DB, so the household and the role are always current.
  const user = await User.findByPk(login.id)
  // An older token version: the password was changed since this login, or
  // the user logged out everywhere.
  if (!user || !user.isActive || login.ver !== user.tokenVersion) {
    return null
  }
  return { id: user.id, householdId: user.householdId, role: user.role }
}

async function verifyToken(req, res, next) {
  const token = readLoginCookie(req)
  if (token === null) {
    return res.status(401).json({ error: 'You are not logged in.' })
  }
  const login = readToken(token)
  req.user = await findPerson(req, login)
  if (req.user === null) {
    return res.status(401).json({ error: 'Invalid or expired token.' })
  }
  // Who uses the app stays logged in.
  if (isTimeToRenew(login)) {
    setLoginCookie(req, res, renewToken(login))
  }
  next()
}

// For a route that needs no login, but answers a person who has one. req.user can be null.
async function readLogin(req, res, next) {
  const token = readLoginCookie(req)
  req.user = token === null ? null : await findPerson(req, readToken(token))
  next()
}

function requireHousehold(req, res, next) {
  if (!req.user.householdId) {
    return res.status(403).json({ error: 'Create or join a household first.' })
  }
  next()
}

function requireAdmin(req, res, next) {
  if (!isAdminRole(req.user.role)) {
    return res.status(403).json({ error: ADMIN_ONLY })
  }
  next()
}

function requireOwner(req, res, next) {
  if (req.user.role !== 'owner') {
    return res.status(403).json({ error: OWNER_ONLY })
  }
  next()
}

async function isInTrial({ householdId }) {
  const household = await Household.findByPk(householdId, { attributes: ['trialEndsAt'] })
  return Boolean(household?.trialEndsAt)
}

// The account of a trial (services/trial.js) has no email and no password, and it ends with its
// household: it may not get into another one, or let anybody in.
async function refuseTrial(req, res, next) {
  if (await isInTrial(req.user)) {
    return res.status(403).json({ error: NOT_IN_A_TRIAL })
  }
  next()
}

async function requireTrial(req, res, next) {
  if (!(await isInTrial(req.user))) {
    return res.status(403).json({ error: NOT_A_TRIAL })
  }
  next()
}

module.exports = {
  verifyToken,
  readLogin,
  requireHousehold,
  requireAdmin,
  requireOwner,
  refuseTrial,
  requireTrial,
}
