// The people of a household: leaving it, removing someone, and their roles.

const { sequelize, User } = require('../models')
const AppError = require('../utils/AppError')
const { newInviteCode } = require('../utils/inviteCode')
const { parseId } = require('../utils/wholeNumber')
const {
  lockOwnHousehold,
  lockActor,
  lockAsAdmin,
  lockAsOwner,
  lockMember,
} = require('./householdLocks')

function takeOutOfHousehold(user, transaction) {
  user.householdId = null
  user.role = null
  user.joinedAt = null
  return user.save({ transaction })
}

async function leaveHousehold(currentUser, { deletesHousehold }) {
  return sequelize.transaction((transaction) =>
    leaveInTransaction(currentUser, deletesHousehold, transaction),
  )
}

// For a join that leaves the old household and for the delete of an account too, so the caller runs
// the transaction. Returns the user, who is in no household now.
// deletesHousehold: true says that the person knows it. A member who reads "Your logs stay" can be
// the last one a second later, when the owner hands the household over and leaves.
async function leaveInTransaction(currentUser, deletesHousehold, transaction) {
  const household = await lockOwnHousehold(currentUser, transaction)
  const user = await lockActor(currentUser, household.id, transaction)

  const memberCount = await User.count({
    where: { householdId: household.id, isActive: true },
    transaction,
  })

  if (user.role === 'owner' && memberCount > 1) {
    throw new AppError(400, 'You own this household. Make another member the owner first.')
  }

  if (memberCount === 1) {
    if (deletesHousehold !== true) {
      throw new AppError(
        409,
        `You are the last one in ${household.name} now. Nothing is deleted yet.`,
      )
    }
    // The database takes the rest along: categories, chores, lists, logs and notes (models/index.js).
    await household.destroy({ transaction })
  }

  return takeOutOfHousehold(user, transaction)
}

// The invite code changes with it: the old link is still in the person's chat, so they could come
// straight back.
async function removeMember(currentUser, targetUserId) {
  const targetId = parseId(targetUserId)
  if (targetId === currentUser.id) {
    throw new AppError(400, 'To leave the household, use leave instead.')
  }

  return sequelize.transaction(async (transaction) => {
    const { household, actor } = await lockAsAdmin(currentUser, transaction)

    const member = await lockMember(targetId, household.id, transaction)
    if (member.role === 'owner') {
      throw new AppError(403, "The owner can't be removed.")
    }
    if (member.role === 'admin' && actor.role !== 'owner') {
      throw new AppError(403, 'Only the owner can remove an admin.')
    }

    await takeOutOfHousehold(member, transaction)
    // A trial never has a code (trial.js).
    if (household.trialEndsAt === null) {
      household.inviteCode = newInviteCode()
      await household.save({ transaction })
    }
    return member
  })
}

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

  return sequelize.transaction(async (transaction) => {
    const { household } = await lockAsOwner(currentUser, transaction)

    const member = await lockMember(targetId, household.id, transaction)
    member.role = role
    await member.save({ transaction })
    return member
  })
}

// The old owner stays as an admin.
async function makeOwner(currentUser, targetUserId) {
  const targetId = parseId(targetUserId)
  if (targetId === currentUser.id) {
    throw new AppError(400, 'You are already the owner.')
  }

  return sequelize.transaction(async (transaction) => {
    const { household, actor } = await lockAsOwner(currentUser, transaction)

    const member = await lockMember(targetId, household.id, transaction)
    actor.role = 'admin'
    member.role = 'owner'
    await actor.save({ transaction })
    await member.save({ transaction })
    return member
  })
}

module.exports = { leaveHousehold, leaveInTransaction, removeMember, setRole, makeOwner }
