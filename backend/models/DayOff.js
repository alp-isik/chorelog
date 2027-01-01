const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')

// Days in a row that a person marked as off, in one household. No reason: why somebody is away can
// be about their health. services/daysOff.js checks the days.
const DayOff = sequelize.define(
  'DayOff',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    // Both count. Days of the household's calendar, like "2026-12-30".
    firstDay: { type: DataTypes.DATEONLY, allowNull: false },
    lastDay: { type: DataTypes.DATEONLY, allowNull: false },
  },
  { tableName: 'days_off', timestamps: true },
)

module.exports = DayOff
