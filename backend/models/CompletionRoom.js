const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')

// A room that a log counts for, as the home was at that moment.
const CompletionRoom = sequelize.define(
  'CompletionRoom',
  {
    completionId: { type: DataTypes.INTEGER, primaryKey: true },
    roomId: { type: DataTypes.INTEGER, primaryKey: true },
  },
  { tableName: 'completion_rooms', timestamps: false },
)

module.exports = CompletionRoom
