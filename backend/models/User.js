const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')
const { nameField } = require('./fields')
const { PERSON_COLORS } = require('../data/personColors')
const { MAX_USERNAME } = require('../utils/limits')

// A person with an account. In one household at a time, or in none.
const User = sequelize.define(
  'User',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    username: nameField('username', 'Username', MAX_USERNAME), // the name that the others see, not unique
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { isEmail: { msg: 'That is not a valid email.' } },
    },
    passwordHash: { type: DataTypes.STRING, allowNull: false },
    // The role in the household. null when the user is not in one.
    // A household has exactly one owner, who can't be removed or demoted.
    role: {
      type: DataTypes.ENUM('owner', 'admin', 'member'),
      allowNull: true,
      defaultValue: null,
    },
    // The person's color in the household. Two people never share one, unless there
    // are more people than colors (services/colors.js). It stays after a leave, for
    // the next household. null: not in a household yet.
    color: { type: DataTypes.ENUM(...PERSON_COLORS), allowNull: true, defaultValue: null },
    // When the person came into the household. null: in none, or already in it before this was kept.
    joinedAt: { type: DataTypes.DATE, allowNull: true, defaultValue: null },
    // Archive flag: deleting the row would wipe the user's completions.
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    // Goes up on a password change and on "Log out everywhere". A token
    // made with an older number is refused, so those phones are logged out.
    tokenVersion: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    // The link for a forgotten password (services/passwordReset.js): the hash of its token, and when
    // it ends. null: no link.
    resetTokenHash: { type: DataTypes.STRING(64), allowNull: true, defaultValue: null },
    resetEndsAt: { type: DataTypes.DATE, allowNull: true, defaultValue: null },
  },
  {
    tableName: 'users',
    timestamps: true,
    // The two hashes are left out of every query unless they are asked
    // for with User.scope("withPassword").
    defaultScope: { attributes: { exclude: ['passwordHash', 'resetTokenHash'] } },
    scopes: { withPassword: {} },
    // A named index, like every unique column, so it has the same name in each database.
    indexes: [
      { name: 'users_email', unique: true, fields: ['email'] },
      { name: 'users_reset_token', unique: true, fields: ['resetTokenHash'] },
    ],
  },
)

module.exports = User
