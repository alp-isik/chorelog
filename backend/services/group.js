// A household: showing it, starting one, its name and time zone, its invite code, and
// joining it. Leaving and the roles are in members.js, the colors in colors.js.

const { sequelize, User, Group } = require('../models')
const { STARTER_CHORES } = require('../data/choreLists')
const { colorFor } = require('../data/personColors')
const AppError = require('../utils/AppError')
const { newInviteCode } = require('../utils/inviteCode')
const { isAdminRole } = require('../utils/roles')
const { addChoreList } = require('./choreList')
const { takenColors } = require('./colors')
const { lockAsAdmin, lockGroup, lockSelf } = require('./groupLocks')

function requireText(value, label) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new AppError(400, `${label} is required and must be text.`)
  }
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

module.exports = {
  getGroup,
  createGroup,
  updateGroup,
  renewInviteCode,
  findByInviteCode,
  joinGroup,
}
