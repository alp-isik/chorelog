const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')
const { nameField, pointsField, requestIdField, hideRequestId } = require('./fields')

const PRIORITIES = ['low', 'medium', 'high']

const Task = sequelize.define(
  'Task',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: nameField('name', 'Chore name', 255),
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
      validate: {
        // A MySQL TEXT column holds 65535 bytes. len counts characters, so
        // text with many multi-byte characters is caught by the error handler.
        len: { args: [0, 65535], msg: 'Description is too long (max 64 KB).' },
      },
    },

    // The points of a chore without options. On a chore with options, the
    // picked option's points count instead. Where members add options
    // (membersAddOptions), this is the points of an option they add, and of a
    // log with no option.
    basePoints: pointsField('Points'),

    priority: {
      type: DataTypes.ENUM(...PRIORITIES),
      allowNull: false,
      defaultValue: 'low',
      // ENUM alone lets a wrong value reach MySQL and come back as a 500.
      // Not isIn: it turns ["low"] into "low" and lets a list through.
      validate: {
        notNull: { msg: 'Priority is required.' },
        isPriority(value) {
          if (!PRIORITIES.includes(value)) {
            throw new Error('Priority must be low, medium or high.')
          }
        },
      },
    },

    hasOptions: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },

    requiresComment: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },

    // A member may add an option (a new dish to "Make dinner"). It gets
    // basePoints, because members can't set points. Such a chore can also be
    // logged without an option.
    membersAddOptions: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }, // archive flag, not a real delete
    requestId: requestIdField(),
  },
  {
    tableName: 'tasks',
    timestamps: true,
    defaultScope: hideRequestId,
    indexes: [
      {
        name: 'tasks_request',
        unique: true,
        fields: ['createdByUserId', 'groupId', 'requestId'],
      },
    ],
  },
)

const PRIORITY_MULTIPLIERS = { low: 1, medium: 2, high: 3 }

module.exports = Task
module.exports.PRIORITY_MULTIPLIERS = PRIORITY_MULTIPLIERS
