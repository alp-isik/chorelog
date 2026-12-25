const jwt = require('jsonwebtoken')
const { User, Group } = require('../models')
const { readLoginCookie } = require('../utils/loginCookie')
const { isAdminRole, ADMIN_ONLY, OWNER_ONLY } = require('../utils/roles')

async function verifyToken(req, res, next) {
  const token = readLoginCookie(req)
  if (token === null) {
    return res.status(401).json({ error: 'You are not logged in.' })
  }

  // Only a bad token gives 401. The database call is kept out of this
  // try/catch: a database error goes to the error handler (503 if it is down).
  let decoded
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET)
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token.' })
  }

  // Read from the DB, so the household and the role are always current.
  const user = await User.findByPk(decoded.id)
  // An older token version: the password was changed since this login, or
  // the user logged out everywhere.
  if (!user || !user.isActive || decoded.ver !== user.tokenVersion) {
    return res.status(401).json({ error: 'Invalid or expired token.' })
  }

  req.user = { id: user.id, groupId: user.groupId, role: user.role }
  next()
}

function requireGroup(req, res, next) {
  if (!req.user.groupId) {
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

// The account of a trial (services/trial.js) has no email and no password, and it ends with its
// household: it may not get into another one, or let anybody in.
async function refuseTrial(req, res, next) {
  const group = await Group.findByPk(req.user.groupId, { attributes: ['trialEndsAt'] })
  if (group?.trialEndsAt) {
    return res.status(403).json({ error: 'Not in a trial. Make an account for that.' })
  }
  next()
}

module.exports = { verifyToken, requireGroup, requireAdmin, requireOwner, refuseTrial }
