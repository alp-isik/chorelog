// The categories of a household: adding, changing and deleting them, and the list of them.
//
// Every change runs under the household lock (groupLocks.js). Without it, it can deadlock with
// the last person who leaves, as that takes the household and its categories along.

const { kindOfName } = require('../data/roomKinds')
const { sequelize, Category, Task } = require('../models')
const AppError = require('../utils/AppError')
const { checkRoomForCategory } = require('./choreLimits')
const { lockAsAdmin } = require('./groupLocks')
const { findActiveRooms, roomsOfChore } = require('./rooms')

// The groups for what has no room (the form of a chore in the app).
const ALWAYS_OFFERED = ['laundry', 'trash', 'pets', 'shopping']

// The fields that updateCategory can change.
const EDITABLE_FIELDS = ['name', 'picture']

// Throws a 404 when the category is not there, or is in another group.
async function findCategoryInGroup(id, groupId, transaction) {
  const category = await Category.findOne({ where: { id, groupId }, transaction })
  if (!category) {
    throw new AppError(404, 'This category is gone already.')
  }
  return category
}

// In a home with rooms, without the ones whose chores all stand in a room or in the whole home, such
// as Kitchen and Cleaning. And without one that has the name of a kind of room and no chores. The ones
// that the form of a chore always offers stay.
async function listCategories(groupId) {
  const [categories, rooms] = await Promise.all([
    Category.findAll({ where: { groupId }, order: [['name', 'ASC']] }),
    findActiveRooms(groupId),
  ])
  if (rooms.length === 0) {
    return categories
  }
  const tasks = await Task.findAll({ where: { groupId, isActive: true } })
  const isRoom = ({ name }) => rooms.some(({ kind }) => kind !== null && kind === kindOfName(name))
  return categories.filter((category) => {
    if (ALWAYS_OFFERED.includes(category.name.toLowerCase())) {
      return true
    }
    const itsTasks = tasks.filter((task) => task.categoryId === category.id)
    return itsTasks.length === 0
      ? !isRoom(category)
      : itsTasks.some((task) => roomsOfChore(task, rooms).length === 0)
  })
}

// The model checks the name and the picture.
async function createCategory(currentUser, input) {
  const { name, picture } = input
  return sequelize.transaction(async (transaction) => {
    await lockAsAdmin(currentUser, transaction)
    await checkRoomForCategory(currentUser.groupId, transaction)
    return Category.create({ name, picture, groupId: currentUser.groupId }, { transaction })
  })
}

// Edits in place, only the fields that are sent: its chores keep pointing at it.
async function updateCategory(currentUser, categoryId, input) {
  return sequelize.transaction(async (transaction) => {
    await lockAsAdmin(currentUser, transaction)
    const category = await findCategoryInGroup(categoryId, currentUser.groupId, transaction)

    for (const field of EDITABLE_FIELDS) {
      if (input[field] !== undefined) {
        category[field] = input[field]
      }
    }
    return category.save({ transaction })
  })
}

// Its chores stay, with no category. Returns the name.
async function deleteCategory(currentUser, categoryId) {
  return sequelize.transaction(async (transaction) => {
    await lockAsAdmin(currentUser, transaction)
    const category = await findCategoryInGroup(categoryId, currentUser.groupId, transaction)
    await category.destroy({ transaction })
    return category.name
  })
}

module.exports = { listCategories, createCategory, updateCategory, deleteCategory }
