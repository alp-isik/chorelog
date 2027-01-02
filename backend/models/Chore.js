const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')
const { nameField, pointsField, roomKindField, textField, requestIdField } = require('./fields')
const { MAX_CHORE_NAME } = require('../utils/limits')

const PRIORITIES = ['low', 'medium', 'high']
const ROOM_SCOPES = ['none', 'home', 'kind', 'room']

// A chore of a household.
const Chore = sequelize.define(
  'Chore',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: nameField('name', 'Chore name', MAX_CHORE_NAME),
    description: textField('The description'),

    // The points of a chore. When an option is picked, its points count instead
    // (services/points.js).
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

    requiresNote: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },

    // Members may add an option too, like a new dish to "Make dinner". Such a chore can also be
    // logged without an option.
    membersAddOptions: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },

    // Where it is done: in no room, in the whole home, in the rooms of one kind (roomKind), or in one
    // room (roomId, in index.js). When that room is taken out, the chore is done in no room. roomId
    // still points at a hidden room, so the chore is back with it. It is empty after a real delete.
    roomScope: {
      type: DataTypes.ENUM(...ROOM_SCOPES),
      allowNull: false,
      defaultValue: 'none',
      validate: {
        notNull: { msg: 'roomScope must be none, home, kind or room.' },
        isRoomScope(value) {
          if (!ROOM_SCOPES.includes(value)) {
            throw new Error('roomScope must be none, home, kind or room.')
          }
        },
      },
    },
    roomKind: roomKindField(),
    // What it gives for one room. null: the same as basePoints.
    roomPoints: { ...pointsField('Points for one room', { allowNull: true }), defaultValue: null },

    // Archive flag: a real delete would take the logs along.
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    requestId: requestIdField(),
  },
  {
    tableName: 'chores',
    timestamps: true,
    // No answer says who added a chore: no screen shows it, and it is about a person.
    defaultScope: { attributes: { exclude: ['requestId', 'createdByUserId'] } },
    validate: {
      hasRoomKind() {
        if (this.roomScope === 'kind' && !this.roomKind) {
          throw new Error('Pick the kind of room.')
        }
      },
    },
    indexes: [
      {
        name: 'chores_request',
        unique: true,
        fields: ['createdByUserId', 'householdId', 'requestId'],
      },
    ],
  },
)

module.exports = Chore
