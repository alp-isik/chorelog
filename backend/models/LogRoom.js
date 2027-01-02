const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')

// A room that a log counts for, as the home was at that moment.
const LogRoom = sequelize.define(
  'LogRoom',
  {
    logId: { type: DataTypes.INTEGER, primaryKey: true },
    roomId: { type: DataTypes.INTEGER, primaryKey: true },
  },
  { tableName: 'log_rooms', timestamps: false },
)

module.exports = LogRoom
