const { DataTypes } = require('sequelize')
const { IANAZone } = require('luxon')
const sequelize = require('../config/database')
const { nameField } = require('./fields')

// A household. People join it with its invite code.
const Group = sequelize.define(
  'Group',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: nameField('name', 'Household name', 50),
    // null in a trial: nobody can join it.
    inviteCode: { type: DataTypes.STRING(8), allowNull: true },
    // Only for a trial (services/trial.js): when it is deleted. null for a real household.
    trialEndsAt: { type: DataTypes.DATE, allowNull: true, defaultValue: null },
    // Decides when "today" and "this week" start for the household,
    // so everyone sees the same scoreboard, also when one of them travels.
    timeZone: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'UTC',
      // "europe/oslo" is saved as "Europe/Oslo", so every screen shows one spelling.
      set(value) {
        if (typeof value === 'string' && IANAZone.isValidZone(value)) {
          value = new Intl.DateTimeFormat('en-US', { timeZone: value }).resolvedOptions().timeZone
        }
        this.setDataValue('timeZone', value)
      },
      validate: {
        isTimeZone(value) {
          if (!IANAZone.isValidZone(value)) {
            throw new Error('The time zone must be a name like Europe/Oslo.')
          }
        },
      },
    },
  },
  {
    tableName: 'groups',
    timestamps: true,
    indexes: [{ name: 'groups_invite_code', unique: true, fields: ['inviteCode'] }],
  },
)

module.exports = Group
