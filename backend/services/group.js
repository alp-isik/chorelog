const { Op } = require('sequelize')
const { sequelize, User, Group } = require('../models')
const AppError = require('../utils/AppError')
const { parseId } = require('../utils/wholeNumber')
const { isAdminRole, ADMIN_ONLY, OWNER_ONLY } = require('../utils/roles')
const { newInviteCode } = require('../utils/inviteCode')
const { PERSON_COLORS, colorFor } = require('../utils/personColors')
const { addChoreList } = require('./choreList')
const { STARTER_CHORES } = require('../data/choreLists')

function requireText(value, label) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new AppError(400, `${label} is required and must be text.`)
  }
}

// Every change to who is in a household, or to their role, starts by
// locking the household's row (SELECT ... FOR UPDATE). Two changes to the
// same household then run one after the other, and each one sees the
// result of the one before. Without this, an owner could leave at the same
// moment someone joins, and the household would be left without an owner.
// A change to a chore or to its options uses it too (controllers/task.js and
// controllers/taskOption.js).
async function lockGroup(groupId, transaction) {
  return Group.findByPk(groupId, { lock: true, transaction })
}

// The user who sends the request, read again under the lock: another
// request may have changed their role or removed them since verifyToken.
async function lockActor(currentUser, groupId, transaction) {
  const actor = await User.findOne({
    where: { id: currentUser.id, groupId },
    lock: true,
    transaction,
  })
  if (!actor) {
    throw new AppError(403, 'You are no longer in this household.')
  }
  return actor
}

// The user who sends the request, read again under a lock, for a change
// made while they are in no household. A delete of the account at the same
// moment may have closed it since verifyToken.
async function lockSelf(currentUser, transaction) {
  const user = await User.findByPk(currentUser.id, { lock: true, transaction })
  if (!user.isActive) {
    throw new AppError(401, 'Invalid or expired token.')
  }
  return user
}

// Locks the household and checks that the user is still an admin of it.
// If a leave closed it a moment ago, the user is gone and gets 403, so a
// closed household never gets a working code again.
async function lockAsAdmin(currentUser, transaction) {
  const group = await lockGroup(currentUser.groupId, transaction)
  const actor = await lockActor(currentUser, group.id, transaction)
  if (!isAdminRole(actor.role)) {
    throw new AppError(403, ADMIN_ONLY)
  }
  return { group, actor }
}

async function lockAsOwner(currentUser, transaction) {
  const group = await lockGroup(currentUser.groupId, transaction)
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
    throw new AppError(404, 'That person is not in your household.')
  }
  return member
}

async function getGroup(currentUser) {
  const [group, members] = await Promise.all([
    Group.findByPk(currentUser.groupId),
    User.findAll({
      where: { groupId: currentUser.groupId, isActive: true },
      attributes: ['id', 'username', 'role', 'color'],
      order: [['id', 'ASC']],
    }),
  ])

  // Only admins see the code, so a kid can't hand it to strangers.
  const inviteCode = isAdminRole(currentUser.role) ? group.inviteCode : null

  return { group, members, inviteCode }
}

// With starterChores: true, the household starts with a small, basic
// chore list. Not sent means no chores.
async function createGroup(currentUser, { name, timeZone, starterChores }) {
  if (timeZone !== undefined) {
    requireText(timeZone, 'The time zone')
  }
  if (starterChores !== undefined && typeof starterChores !== 'boolean') {
    throw new AppError(400, 'starterChores must be true or false.')
  }

  return sequelize.transaction(async (t) => {
    const user = await lockSelf(currentUser, t)
    if (user.groupId) {
      throw new AppError(400, 'Leave your household before you create a new one.')
    }

    const group = await Group.create(
      { name, timeZone, inviteCode: newInviteCode() },
      { transaction: t },
    )
    user.groupId = group.id
    user.role = 'owner'
    user.color = colorFor(user.color, [])
    await user.save({ transaction: t })

    if (starterChores) {
      await addChoreList(STARTER_CHORES, { groupId: group.id, userId: user.id }, t)
    }

    return group
  })
}

async function updateGroup(currentUser, { name, timeZone }) {
  if (timeZone !== undefined) {
    requireText(timeZone, 'The time zone')
  }

  return sequelize.transaction(async (t) => {
    const { group } = await lockAsAdmin(currentUser, t)
    if (name !== undefined) {
      group.name = name
    }
    if (timeZone !== undefined) {
      group.timeZone = timeZone
    }
    await group.save({ transaction: t })
    return group
  })
}

// The old code stops working at once. For a code that got out.
async function renewInviteCode(currentUser) {
  return sequelize.transaction(async (t) => {
    const { group } = await lockAsAdmin(currentUser, t)
    group.inviteCode = newInviteCode()
    await group.save({ transaction: t })
    return group
  })
}

const NO_SUCH_CODE = 'No household has this invite code.'

function tidyInviteCode(text) {
  return text.trim().toUpperCase()
}

// The household behind an invite code, for someone who has no account yet.
async function findByInviteCode(inviteCode) {
  const code = tidyInviteCode(inviteCode)
  const group = await Group.findOne({ where: { inviteCode: code } })
  // MySQL also finds a code with other accents: only the same letters count.
  if (group?.inviteCode !== code) {
    throw new AppError(404, NO_SUCH_CODE)
  }
  return group
}

async function joinGroup(currentUser, inviteCode) {
  requireText(inviteCode, 'The invite code')
  const code = tidyInviteCode(inviteCode)

  // Find the id first, then lock by id like every other change does.
  // Locking through the invite code index instead deadlocked with a leave
  // that closes the household at the same moment.
  const found = await Group.findOne({
    where: { inviteCode: code },
    attributes: ['id'],
  })
  if (!found) {
    throw new AppError(404, NO_SUCH_CODE)
  }

  return sequelize.transaction(async (t) => {
    const group = await lockGroup(found.id, t)
    // Read again under the lock: the code may have changed or been closed.
    if (group.inviteCode !== code) {
      throw new AppError(404, NO_SUCH_CODE)
    }

    const user = await lockSelf(currentUser, t)
    if (user.groupId === group.id) {
      throw new AppError(400, 'You are already in this household.')
    }
    if (user.groupId) {
      throw new AppError(400, 'Leave your household before you join another.')
    }

    user.groupId = group.id
    user.role = 'member'
    user.color = colorFor(user.color, await takenColors(group.id, t))
    await user.save({ transaction: t })

    return group
  })
}

// Read it after lockGroup, so no one else comes in or picks a color meanwhile.
async function takenColors(groupId, transaction) {
  const members = await User.findAll({
    where: { groupId, isActive: true },
    attributes: ['color'],
    transaction,
  })
  return members.map((member) => member.color)
}

// Under the lock, two people who pick the same color at the same moment come one
// after the other: the second one finds it taken.
async function pickColor(currentUser, color) {
  if (!PERSON_COLORS.includes(color)) {
    throw new AppError(400, `The color must be one of these: ${PERSON_COLORS.join(', ')}.`)
  }

  return sequelize.transaction(async (t) => {
    const group = await lockGroup(currentUser.groupId, t)
    const user = await lockActor(currentUser, group.id, t)
    // Nothing changes: the pick was sent twice, or this person shares the color in a
    // household of more than 8.
    if (user.color === color) {
      return user
    }

    const holder = await User.findOne({
      where: { groupId: group.id, isActive: true, color, id: { [Op.ne]: user.id } },
      transaction: t,
    })
    if (holder) {
      throw new AppError(409, `${holder.username} has that color.`)
    }
    user.color = color
    await user.save({ transaction: t })
    return user
  })
}

// Gives a color to everyone in a household who has none: accounts from before
// people had colors. In the order of the accounts, as the app showed them then.
// server.js runs it at each start. It finds nobody when all have one.
async function giveMissingColors() {
  const withoutColor = { groupId: { [Op.ne]: null }, isActive: true, color: null }
  const rows = await User.findAll({ where: withoutColor, attributes: ['groupId'] })
  const groupIds = new Set(rows.map((row) => row.groupId))

  for (const groupId of groupIds) {
    await sequelize.transaction(async (t) => {
      await lockGroup(groupId, t)
      const members = await User.findAll({
        where: { groupId, isActive: true },
        order: [['id', 'ASC']],
        transaction: t,
      })
      for (const member of members.filter((member) => member.color === null)) {
        member.color = colorFor(
          null,
          members.map((other) => other.color),
        )
        await member.save({ transaction: t })
      }
    })
  }
}

function takeOutOfGroup(user, transaction) {
  user.groupId = null
  user.role = null
  return user.save({ transaction })
}

// The owner must hand the household to someone first, unless they are
// the last one in it. The last one out closes it: the invite code stops
// working, so nobody can join an empty household. Its history is kept.
async function leaveGroup(currentUser) {
  return sequelize.transaction((t) => leaveInTransaction(currentUser, t))
}

// The steps of a leave, in a transaction the caller runs.
async function leaveInTransaction(currentUser, t) {
  const group = await lockGroup(currentUser.groupId, t)
  const user = await lockActor(currentUser, group.id, t)

  const memberCount = await User.count({
    where: { groupId: group.id, isActive: true },
    transaction: t,
  })

  if (user.role === 'owner' && memberCount > 1) {
    throw new AppError(400, 'You own this household. Make another member the owner first.')
  }

  if (memberCount === 1) {
    group.inviteCode = null
    await group.save({ transaction: t })
  }

  await takeOutOfGroup(user, t)
}

// Admins can remove members. Only the owner can remove an admin.
// Nobody can remove the owner.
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

module.exports = {
  lockGroup,
  getGroup,
  createGroup,
  updateGroup,
  renewInviteCode,
  findByInviteCode,
  joinGroup,
  pickColor,
  giveMissingColors,
  leaveGroup,
  leaveInTransaction,
  lockSelf,
  removeMember,
  setRole,
  makeOwner,
}
