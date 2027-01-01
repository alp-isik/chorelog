const sequelize = require('../config/database')

const Group = require('./Group')
const User = require('./User')
const Category = require('./Category')
const Task = require('./Task')
const TaskOption = require('./TaskOption')
const TaskCompletion = require('./TaskCompletion')
const Floor = require('./Floor')
const Room = require('./Room')
const CompletionRoom = require('./CompletionRoom')
const DayOff = require('./DayOff')

// SET NULL, not CASCADE: the delete of a household never takes an account with it.
Group.hasMany(User, { foreignKey: 'groupId', onDelete: 'SET NULL' })
User.belongsTo(Group, { foreignKey: 'groupId', as: 'group' })

Group.hasMany(Task, { foreignKey: 'groupId', onDelete: 'CASCADE' })
Task.belongsTo(Group, { foreignKey: 'groupId', as: 'group' })

Group.hasMany(Category, { foreignKey: 'groupId', onDelete: 'CASCADE' })
Category.belongsTo(Group, { foreignKey: 'groupId', as: 'group' })

// No cascade: deleting a category leaves its tasks uncategorized.
Category.hasMany(Task, { foreignKey: 'categoryId', onDelete: 'SET NULL' })
Task.belongsTo(Category, { foreignKey: 'categoryId', as: 'category' })

// No cascade: deleting a user must not wipe every task they created.
User.hasMany(Task, { foreignKey: 'createdByUserId' })
Task.belongsTo(User, { foreignKey: 'createdByUserId', as: 'creator' })

Task.hasMany(TaskOption, {
  foreignKey: 'taskId',
  onDelete: 'CASCADE',
  as: 'options',
})
TaskOption.belongsTo(Task, { foreignKey: 'taskId' })

// The kind a dish is under ("Pasta"), or null. Two levels, never more. Removing a kind
// moves its dishes first (services/taskOption.js): SET NULL is for a deleted task,
// which takes all its options at once.
TaskOption.belongsTo(TaskOption, { foreignKey: 'parentId', as: 'parent', onDelete: 'SET NULL' })

Task.hasMany(TaskCompletion, { foreignKey: 'taskId', onDelete: 'CASCADE' })
TaskCompletion.belongsTo(Task, { foreignKey: 'taskId', as: 'task' })

TaskOption.hasMany(TaskCompletion, { foreignKey: 'selectedOptionId' }) // nullable: a log can have no option
TaskCompletion.belongsTo(TaskOption, {
  foreignKey: 'selectedOptionId',
  as: 'option',
})

User.hasMany(TaskCompletion, { foreignKey: 'userId', onDelete: 'CASCADE' })
TaskCompletion.belongsTo(User, { foreignKey: 'userId', as: 'user' })

Group.hasMany(Floor, { foreignKey: 'groupId', onDelete: 'CASCADE' })
Group.hasMany(Room, { foreignKey: 'groupId', onDelete: 'CASCADE' })
// SET NULL, not CASCADE: the delete of a floor never takes a room with its logs along.
Floor.hasMany(Room, { foreignKey: 'floorId', onDelete: 'SET NULL' })
Room.belongsTo(Floor, { foreignKey: 'floorId', as: 'floor' })
// The one room of a chore with the roomScope "room".
Room.hasMany(Task, { foreignKey: 'roomId', onDelete: 'SET NULL' })
Task.belongsTo(Room, { foreignKey: 'roomId', as: 'room' })

TaskCompletion.hasMany(CompletionRoom, {
  foreignKey: 'completionId',
  onDelete: 'CASCADE',
  as: 'places',
})
CompletionRoom.belongsTo(TaskCompletion, { foreignKey: 'completionId', as: 'completion' })
Room.hasMany(CompletionRoom, { foreignKey: 'roomId', onDelete: 'CASCADE' })
CompletionRoom.belongsTo(Room, { foreignKey: 'roomId', as: 'room' })

Group.hasMany(DayOff, { foreignKey: { name: 'groupId', allowNull: false }, onDelete: 'CASCADE' })
User.hasMany(DayOff, { foreignKey: { name: 'userId', allowNull: false }, onDelete: 'CASCADE' })

module.exports = {
  sequelize,
  Group,
  User,
  Category,
  Task,
  TaskOption,
  TaskCompletion,
  Floor,
  Room,
  CompletionRoom,
  DayOff,
}
