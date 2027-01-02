// The locks that every change to a household takes first: to who is in it, to a role or a color,
// and to a chore, its options or a category.
//
// The first lock is always the household's row (SELECT ... FOR UPDATE), so two changes to one
// household run one after the other. Without it, the last person could leave while someone joins, and
// the household would be deleted under the new one.

const { User, Group } = require('../models')
const AppError = require('../utils/AppError')
const {
  isAdminRole,
  ADMIN_ONLY,
  OWNER_ONLY,
  NOT_IN_HOUSEHOLD,
  NOT_ANY_MORE,
} = require('../utils/roles')

// null when the household is gone: the last person just left it.
async function lockGroup(groupId, transaction) {
  return Group.findByPk(groupId, { lock: true, transaction })
}

// For a move from one household to another: the lowest id first, so two people who swap homes at the
// same moment never wait for each other. ids can hold null, for no household. Returns the households
// that are still there.
async function lockGroups(ids, transaction) {
  const inOrder = ids.filter((id) => id !== null).sort((a, b) => a - b)
  const groups = []
  for (const id of inOrder) {
    groups.push(await lockGroup(id, transaction))
  }
  return groups.filter((group) => group !== null)
}

// The household of the user who sends the request.
async function lockOwnGroup(currentUser, transaction) {
  const group = await lockGroup(currentUser.groupId, transaction)
  if (!group) {
    throw new AppError(403, NOT_ANY_MORE)
  }
  return group
}

// The user who sends the request, read again: another request may have changed their role or
// removed them since verifyToken.
// A change that does not write this row passes LOCK.SHARE. MySQL locks the person of a new log in
// the same shared way, for its foreign key, so a log and this change never wait for each other
// here. A full lock could end in a deadlock with a log by the same person.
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

// The user who sends the request, read again, for a change that needs no household: a create, a
// join, a new name. The account may be deleted since verifyToken. A trial that ended leaves no row.
async function lockSelf(currentUser, transaction) {
  const user = await User.findByPk(currentUser.id, { lock: true, transaction })
  if (!user?.isActive) {
    throw new AppError(401, 'Invalid or expired token.')
  }
  return user
}

// The lock on the user is shared, so a change that writes the admin's own row can't start here.
async function lockAsAdmin(currentUser, transaction) {
  const group = await lockOwnGroup(currentUser, transaction)
  const actor = await lockActor(currentUser, group.id, transaction, transaction.LOCK.SHARE)
  if (!isAdminRole(actor.role)) {
    throw new AppError(403, ADMIN_ONLY)
  }
  return { group, actor }
}

// A full lock: a new owner means that the row of the old one changes too (makeOwner in members.js).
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
  lockGroups,
  lockOwnGroup,
  lockActor,
  lockSelf,
  lockAsAdmin,
  lockAsOwner,
  lockMember,
}
