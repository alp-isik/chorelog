// The color of each person in a household. The 8 colors are in data/personColors.js.

const { Op } = require('sequelize')
const { sequelize, User } = require('../models')
const { PERSON_COLORS, colorFor } = require('../data/personColors')
const AppError = require('../utils/AppError')
const { lockGroup, lockActor } = require('./groupLocks')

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

module.exports = { takenColors, pickColor, giveMissingColors }
