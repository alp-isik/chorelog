const sequelize = require('../config/database')

const Household = require('./Household')
const User = require('./User')
const Category = require('./Category')
const Chore = require('./Chore')
const ChoreOption = require('./ChoreOption')
const Log = require('./Log')
const Floor = require('./Floor')
const Room = require('./Room')
const LogRoom = require('./LogRoom')
const DayOff = require('./DayOff')

// SET NULL, not CASCADE: the delete of a household never takes an account with it.
Household.hasMany(User, { foreignKey: 'householdId', onDelete: 'SET NULL' })
User.belongsTo(Household, { foreignKey: 'householdId', as: 'household' })

Household.hasMany(Chore, { foreignKey: 'householdId', onDelete: 'CASCADE' })
Chore.belongsTo(Household, { foreignKey: 'householdId', as: 'household' })

Household.hasMany(Category, { foreignKey: 'householdId', onDelete: 'CASCADE' })
Category.belongsTo(Household, { foreignKey: 'householdId', as: 'household' })

// No cascade: deleting a category leaves its chores uncategorized.
Category.hasMany(Chore, { foreignKey: 'categoryId', onDelete: 'SET NULL' })
Chore.belongsTo(Category, { foreignKey: 'categoryId', as: 'category' })

// No cascade: deleting a user must not wipe every chore they created.
User.hasMany(Chore, { foreignKey: 'createdByUserId' })
Chore.belongsTo(User, { foreignKey: 'createdByUserId', as: 'creator' })

Chore.hasMany(ChoreOption, {
  foreignKey: 'choreId',
  onDelete: 'CASCADE',
  as: 'options',
})
ChoreOption.belongsTo(Chore, { foreignKey: 'choreId' })

// The kind a dish is under ("Pasta"), or null. Two levels, never more. Removing a kind
// moves its dishes first (services/choreOption.js): SET NULL is for a deleted chore,
// which takes all its options at once.
ChoreOption.belongsTo(ChoreOption, { foreignKey: 'parentId', as: 'parent', onDelete: 'SET NULL' })

Chore.hasMany(Log, { foreignKey: 'choreId', onDelete: 'CASCADE' })
Log.belongsTo(Chore, { foreignKey: 'choreId', as: 'chore' })

ChoreOption.hasMany(Log, { foreignKey: 'selectedOptionId' }) // nullable: a log can have no option
Log.belongsTo(ChoreOption, {
  foreignKey: 'selectedOptionId',
  as: 'option',
})

User.hasMany(Log, { foreignKey: 'userId', onDelete: 'CASCADE' })
Log.belongsTo(User, { foreignKey: 'userId', as: 'user' })

Household.hasMany(Floor, { foreignKey: 'householdId', onDelete: 'CASCADE' })
Household.hasMany(Room, { foreignKey: 'householdId', onDelete: 'CASCADE' })
// SET NULL, not CASCADE: the delete of a floor never takes a room with its logs along.
Floor.hasMany(Room, { foreignKey: 'floorId', onDelete: 'SET NULL' })
Room.belongsTo(Floor, { foreignKey: 'floorId', as: 'floor' })
// The one room of a chore with the roomScope "room".
Room.hasMany(Chore, { foreignKey: 'roomId', onDelete: 'SET NULL' })
Chore.belongsTo(Room, { foreignKey: 'roomId', as: 'room' })

Log.hasMany(LogRoom, {
  foreignKey: 'logId',
  onDelete: 'CASCADE',
  as: 'places',
})
LogRoom.belongsTo(Log, { foreignKey: 'logId', as: 'log' })
Room.hasMany(LogRoom, { foreignKey: 'roomId', onDelete: 'CASCADE' })
LogRoom.belongsTo(Room, { foreignKey: 'roomId', as: 'room' })

Household.hasMany(DayOff, {
  foreignKey: { name: 'householdId', allowNull: false },
  onDelete: 'CASCADE',
})
User.hasMany(DayOff, { foreignKey: { name: 'userId', allowNull: false }, onDelete: 'CASCADE' })

module.exports = {
  sequelize,
  Household,
  User,
  Category,
  Chore,
  ChoreOption,
  Log,
  Floor,
  Room,
  LogRoom,
  DayOff,
}
