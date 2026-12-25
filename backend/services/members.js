// The people of a household: leaving it, removing someone, and their roles.

const { sequelize, User } = require('../models')
const AppError = require('../utils/AppError')
const { newInviteCode } = require('../utils/inviteCode')
const { parseId } = require('../utils/wholeNumber')
const { lockOwnGroup, lockActor, lockAsAdmin, lockAsOwner, lockMember } = require('./groupLocks')

function takeOutOfGroup(user, transaction) {
  user.groupId = null
  user.role = null
  return user.save({ transaction })
}

// The owner must hand the household to someone first, unless they are
// the last one in it. The last one out deletes it, with everything in it:
// nobody could open it any more.
async function leaveGroup(currentUser, { deletesHousehold }) {
  return sequelize.transaction((t) => leaveInTransaction(currentUser, deletesHousehold, t))
}

// The steps of a leave, in a transaction the caller runs. deletesHousehold: true says that the
// person knows it. A member who looks at "Your logs stay" can be the last one a second later: the
// owner made them the owner and left.
async function leaveInTransaction(currentUser, deletesHousehold, t) {
  const group = await lockOwnGroup(currentUser, t)
  const user = await lockActor(currentUser, group.id, t)

  const memberCount = await User.count({
    where: { groupId: group.id, isActive: true },
    transaction: t,
  })

  if (user.role === 'owner' && memberCount > 1) {
    throw new AppError(400, 'You own this household. Make another member the owner first.')
  }

  if (memberCount === 1) {
    if (deletesHousehold !== true) {
      throw new AppError(409, `You are the last one in ${group.name} now. Nothing is deleted yet.`)
    }
    // The database takes the rest along: categories, chores, lists, logs and notes (models/index.js).
    await group.destroy({ transaction: t })
  }

  await takeOutOfGroup(user, t)
}

// Admins can remove members. Only the owner can remove an admin.
// Nobody can remove the owner. The invite code changes with it: an admin knows the old one,
// and the link is still in their chat, so they could come straight back.
async function removeMember(currentUser, targetUserId) {
  const targetId = parseId(targetUserId)
  if (targetId === currentUser.id) {
    throw new AppError(400, 'To leave the household, use leave instead.')
  }

  return sequelize.transaction(async (t) => {
    const { group, actor } = await lockAsAdmin(currentUser, t)

    const member = await lockMember(targetId, group.id, t)
    if (member.role === 'owner') {
      throw new AppError(403, "The owner can't be removed.")
    }
    if (member.role === 'admin' && actor.role !== 'owner') {
      throw new AppError(403, 'Only the owner can remove an admin.')
    }

    await takeOutOfGroup(member, t)
    // A trial never has a code (trial.js).
    if (group.trialEndsAt === null) {
      group.inviteCode = newInviteCode()
      await group.save({ transaction: t })
    }
    return member
  })
}

// Only the owner gives or takes the admin role, so two admins can never
// demote each other.
async function setRole(currentUser, targetUserId, role) {
  const targetId = parseId(targetUserId)
  if (role !== 'admin' && role !== 'member') {
    throw new AppError(
      400,
      "role must be 'admin' or 'member'. To hand over the household, use make-owner.",
    )
  }
  if (targetId === currentUser.id) {
    throw new AppError(400, "You can't change your own role.")
  }

  return sequelize.transaction(async (t) => {
    const { group } = await lockAsOwner(currentUser, t)

    const member = await lockMember(targetId, group.id, t)
    member.role = role
    await member.save({ transaction: t })
    return member
  })
}

// The old owner stays as an admin.
async function makeOwner(currentUser, targetUserId) {
  const targetId = parseId(targetUserId)
  if (targetId === currentUser.id) {
    throw new AppError(400, 'You are already the owner.')
  }

  return sequelize.transaction(async (t) => {
    const { group, actor } = await lockAsOwner(currentUser, t)

    const member = await lockMember(targetId, group.id, t)
    actor.role = 'admin'
    member.role = 'owner'
    await actor.save({ transaction: t })
    await member.save({ transaction: t })
    return member
  })
}

module.exports = { leaveGroup, leaveInTransaction, removeMember, setRole, makeOwner }
