const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')
const { nameField } = require('./fields')
const { PERSON_COLORS } = require('../data/personColors')

const User = sequelize.define(
  'User',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    username: nameField('username', 'Username', 30), // display name, freely changeable, not unique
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
    // Archive flag: deleting the row would wipe the user's completions.
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    // Goes up on a password change and on "Log out everywhere". A token
    // made with an older number is refused, so those phones are logged out.
    tokenVersion: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
  },
  {
    tableName: 'users',
    timestamps: true,
    // The password hash is left out of every query unless it is asked
    // for with User.scope("withPassword").
    defaultScope: { attributes: { exclude: ['passwordHash'] } },
    scopes: { withPassword: {} },
    // Unique email as a named index. `unique: true` on the column made
    // sync({ alter: true }) add another copy of the index on every start.
    indexes: [{ name: 'users_email', unique: true, fields: ['email'] }],
  },
)

module.exports = User
