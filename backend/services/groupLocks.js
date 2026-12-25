// The locks that every change to a household takes first. They keep two changes at the
// same moment from getting in each other's way.

const { User, Group } = require('../models')
const AppError = require('../utils/AppError')
const {
  isAdminRole,
  ADMIN_ONLY,
  OWNER_ONLY,
  NOT_IN_HOUSEHOLD,
  NOT_ANY_MORE,
} = require('../utils/roles')

// Every change to who is in a household, or to their role, starts by
// locking the household's row (SELECT ... FOR UPDATE). Two changes to the
// same household then run one after the other, and each one sees the
// result of the one before. Without this, an owner could leave at the same
// moment someone joins, and the household would be left without an owner.
// A change to a chore or to its options does too (services/task.js and
// services/taskOption.js).
// null when the household is gone: the last person just left it.
async function lockGroup(groupId, transaction) {
  return Group.findByPk(groupId, { lock: true, transaction })
}

// The household of the user who sends the request.
async function lockOwnGroup(currentUser, transaction) {
  const group = await lockGroup(currentUser.groupId, transaction)
  if (!group) {
    throw new AppError(403, NOT_ANY_MORE)
  }
  return group
}

// The user who sends the request, read again under the lock: another
// request may have changed their role or removed them since verifyToken.
// A log locks the person who logs it with LOCK.SHARE, and the chore. A change to a chore
// takes the same shared lock: with a full one, it deadlocks with the person's own log.
async function lockActor(currentUser, groupId, transaction, lock = transaction.LOCK.UPDATE) {
  const actor = await User.findOne({
    where: { id: currentUser.id, groupId },
    lock,
    transaction,
  })
  if (!actor) {
    throw new AppError(403, NOT_ANY_MORE)
  }
  return actor
}

// The user who sends the request, read again under a lock, for a change that
// needs no household: a create, a join, a new name. A delete of the account at
// the same moment may have closed it since verifyToken. No row: the account of a trial that is over.
async function lockSelf(currentUser, transaction) {
  const user = await User.findByPk(currentUser.id, { lock: true, transaction })
  if (!user?.isActive) {
    throw new AppError(401, 'Invalid or expired token.')
  }
  return user
}

// Locks the household and checks that the user is still an admin of it.
// The lock on the user is shared
// (lockActor), so a change that writes the admin's own row can't start here.
async function lockAsAdmin(currentUser, transaction) {
  const group = await lockOwnGroup(currentUser, transaction)
  const actor = await lockActor(currentUser, group.id, transaction, transaction.LOCK.SHARE)
  if (!isAdminRole(actor.role)) {
    throw new AppError(403, ADMIN_ONLY)
  }
  return { group, actor }
}

async function lockAsOwner(currentUser, transaction) {
  const group = await lockOwnGroup(currentUser, transaction)
  const actor = await lockActor(currentUser, group.id, transaction)
  if (actor.role !== 'owner') {
    throw new AppError(403, OWNER_ONLY)
  }
  return { group, actor }
}

async function lockMember(targetId, groupId, transaction) {
  const member = await User.findOne({
    where: { id: targetId, groupId, isActive: true },
    lock: true,
    transaction,
  })
  if (!member) {
    throw new AppError(404, NOT_IN_HOUSEHOLD)
  }
  return member
}

module.exports = {
  lockGroup,
  lockOwnGroup,
  lockActor,
  lockSelf,
  lockAsAdmin,
  lockAsOwner,
  lockMember,
}
