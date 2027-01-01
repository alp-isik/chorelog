// The color of each person in a household. The 8 colors are in data/personColors.js.

const { Op } = require('sequelize')
const { sequelize, User } = require('../models')
const { PERSON_COLORS } = require('../data/personColors')
const AppError = require('../utils/AppError')
const { lockOwnGroup, lockActor } = require('./groupLocks')

// Read it after lockGroup, so no one else comes in or picks a color meanwhile.
async function takenColors(groupId, transaction) {
  const members = await User.findAll({
    where: { groupId, isActive: true },
    attributes: ['color'],
    transaction,
  })
  return members.map((member) => member.color)
}

async function pickColor(currentUser, color) {
  if (!PERSON_COLORS.includes(color)) {
    throw new AppError(400, `The color must be one of these: ${PERSON_COLORS.join(', ')}.`)
  }

  return sequelize.transaction(async (transaction) => {
    const group = await lockOwnGroup(currentUser, transaction)
    const user = await lockActor(currentUser, group.id, transaction)
    // The pick was sent twice, or this person shares the color in a household of more than 8.
    if (user.color === color) {
      return user
    }

    const holder = await User.findOne({
      where: { groupId: group.id, isActive: true, color, id: { [Op.ne]: user.id } },
      transaction,
    })
    if (holder) {
      throw new AppError(409, `${holder.username} has that color.`)
    }
    user.color = color
    await user.save({ transaction })
    return user
  })
}

module.exports = { takenColors, pickColor }
