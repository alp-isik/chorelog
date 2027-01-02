const { DataTypes } = require('sequelize')
const { IANAZone } = require('luxon')
const sequelize = require('../config/database')
const { nameField } = require('./fields')
const { MAX_NAME } = require('../utils/limits')

const WRONG_TIME_ZONE = 'The time zone must be a name like Europe/Oslo.'

function isTimeZoneName(value) {
  return typeof value === 'string' && IANAZone.isValidZone(value)
}

// A household. People join it with its invite code.
const Household = sequelize.define(
  'Household',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: nameField('name', 'Household name', MAX_NAME),
    // null in a trial: nobody can join it.
    inviteCode: { type: DataTypes.STRING(8), allowNull: true },
    // Only for a trial (services/trial.js): when it is deleted. null for a real household.
    trialEndsAt: { type: DataTypes.DATE, allowNull: true, defaultValue: null },
    // Only for the app: it then says no points and shows no race. They count on all the same.
    pointsHidden: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    // Decides when "today" and "this week" start for the household,
    // so everyone sees the same scoreboard, also when one of them travels.
    timeZone: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'UTC',
      // "europe/oslo" is saved as "Europe/Oslo", so every screen shows one spelling.
      set(value) {
        if (isTimeZoneName(value)) {
          value = new Intl.DateTimeFormat('en-US', { timeZone: value }).resolvedOptions().timeZone
        }
        this.setDataValue('timeZone', value)
      },
      validate: {
        notNull: { msg: WRONG_TIME_ZONE },
        isTimeZone(value) {
          if (!isTimeZoneName(value)) {
            throw new Error(WRONG_TIME_ZONE)
          }
        },
      },
    },
  },
  {
    tableName: 'households',
    timestamps: true,
    indexes: [{ name: 'households_invite_code', unique: true, fields: ['inviteCode'] }],
  },
)

module.exports = Household
