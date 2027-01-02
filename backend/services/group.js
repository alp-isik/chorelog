// A household: showing it, starting one, its name, time zone and hidden points, its invite code, and
// joining it.

const { sequelize, User, Group } = require('../models')
const { STARTER_CHORES, PETS, petChoreList } = require('../data/choreLists')
const { colorFor } = require('../data/personColors')
const AppError = require('../utils/AppError')
const { checkFlags } = require('../utils/flags')
const { newInviteCode } = require('../utils/inviteCode')
const { isAdminRole, NOT_ANY_MORE, NOT_IN_A_TRIAL } = require('../utils/roles')
const { addChoreList } = require('./choreList')
const { takenColors } = require('./colors')
const { findGroup } = require('./findGroup')
const { lockAsAdmin, lockGroups, lockSelf } = require('./groupLocks')
const { leaveInTransaction } = require('./members')

function requireText(value, label) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new AppError(400, `${label} is required and must be text.`)
  }
}

function checkPets(pets) {
  if (!Array.isArray(pets) || !pets.every((pet) => PETS.includes(pet))) {
    throw new AppError(400, `pets must be a list of: ${PETS.join(', ')}.`)
  }
}

async function getGroup(currentUser) {
  const group = await findGroup(currentUser.groupId)
  // After the household, not at the same time: a removal makes a new invite code, and who was
  // removed since verifyToken must not get that one.
  const members = await User.findAll({
    where: { groupId: group.id, isActive: true },
    attributes: ['id', 'username', 'role', 'color'],
    order: [['id', 'ASC']],
  })
  const me = members.find((member) => member.id === currentUser.id)
  if (!me) {
    throw new AppError(403, NOT_ANY_MORE)
  }

  // Only admins see the code, so a kid can't hand it to strangers.
  const inviteCode = isAdminRole(me.role) ? group.inviteCode : null
  return { group, members, inviteCode }
}

// starterChores: true adds the common chores. pets: some of PETS, for their chores.
async function createGroup(currentUser, { name, timeZone, starterChores, pets = [] }) {
  if (timeZone !== undefined) {
    requireText(timeZone, 'The time zone')
  }
  checkFlags({ starterChores })
  checkPets(pets)

  return sequelize.transaction(async (transaction) => {
    const user = await lockSelf(currentUser, transaction)
    if (user.groupId) {
      throw new AppError(400, 'Leave your household before you create a new one.')
    }

    const group = await Group.create(
      { name, timeZone, inviteCode: newInviteCode() },
      { transaction },
    )
    user.groupId = group.id
    user.role = 'owner'
    user.joinedAt = new Date()
    user.color = colorFor(user.color, [])
    await user.save({ transaction })

    const chores = [...(starterChores ? STARTER_CHORES : []), ...petChoreList(pets)]
    await addChoreList(chores, { groupId: group.id, userId: user.id }, transaction)

    return group
  })
}

async function updateGroup(currentUser, { name, timeZone, pointsHidden }) {
  if (timeZone !== undefined) {
    requireText(timeZone, 'The time zone')
  }
  checkFlags({ pointsHidden })

  return sequelize.transaction(async (transaction) => {
    const { group } = await lockAsAdmin(currentUser, transaction)
    if (name !== undefined) {
      group.name = name
    }
    if (timeZone !== undefined) {
      group.timeZone = timeZone
    }
    if (pointsHidden !== undefined) {
      group.pointsHidden = pointsHidden
    }
    await group.save({ transaction })
    return group
  })
}

async function renewInviteCode(currentUser) {
  return sequelize.transaction(async (transaction) => {
    const { group } = await lockAsAdmin(currentUser, transaction)
    group.inviteCode = newInviteCode()
    await group.save({ transaction })
    return group
  })
}

const NO_SUCH_CODE = 'No household has this invite code.'

// Capitals, spaces and dashes do not matter: people write a code down in two halves ("ABCD-2345").
async function findByInviteCode(inviteCode) {
  const code = inviteCode.toUpperCase().replace(/[\s\p{Dash}]/gu, '')
  const group = await Group.findOne({ where: { inviteCode: code } })
  // MySQL also finds a code with other accents: only the same letters count.
  if (group?.inviteCode !== code) {
    throw new AppError(404, NO_SUCH_CODE)
  }
  return group
}

// leavesHousehold: true says that the person knows that they leave the household they are in. The
// leave and the join are one transaction: when one is refused, nothing changes. deletesHousehold: as
// for a leave (members.js).
async function joinGroup(currentUser, { inviteCode, leavesHousehold, deletesHousehold }) {
  requireText(inviteCode, 'The invite code')
  checkFlags({ leavesHousehold, deletesHousehold })
  // The id first, then the lock by id: a lock through the index of the invite code deadlocked
  // with a leave of the last person.
  const found = await findByInviteCode(inviteCode)

  return sequelize.transaction(async (transaction) => {
    const oldId = leavesHousehold && currentUser.groupId !== found.id ? currentUser.groupId : null
    const locked = await lockGroups([found.id, oldId], transaction)
    const group = locked.find(({ id }) => id === found.id)
    // Since then, the code may have changed, or the household is gone.
    if (group?.inviteCode !== found.inviteCode) {
      throw new AppError(404, NO_SUCH_CODE)
    }

    let user = await lockSelf(currentUser, transaction)
    if (user.groupId === group.id) {
      throw new AppError(400, 'You are already in this household.')
    }
    if (user.groupId && !leavesHousehold) {
      throw new AppError(400, 'Leave your household before you join another.')
    }
    if (user.groupId) {
      // The person of a trial has no account, and ends with it.
      if (locked.some(({ id, trialEndsAt }) => id === user.groupId && trialEndsAt)) {
        throw new AppError(403, NOT_IN_A_TRIAL)
      }
      user = await leaveInTransaction(currentUser, deletesHousehold, transaction)
    }

    user.groupId = group.id
    user.role = 'member'
    user.joinedAt = new Date()
    user.color = colorFor(user.color, await takenColors(group.id, transaction))
    await user.save({ transaction })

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
