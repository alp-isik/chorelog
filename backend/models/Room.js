const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')
const { nameField, pictureField, roomKindField } = require('./fields')
const { MAX_NAME } = require('../utils/limits')

const Room = sequelize.define(
  'Room',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: nameField('name', 'Room name', MAX_NAME),
    kind: roomKindField(), // null: a room of their own, like "Sauna"
    picture: pictureField(),
    // The place among all rooms of the home, floor by floor.
    position: { type: DataTypes.INTEGER, allowNull: false },
    // Archive flag: a removed room that was logged stays, so its logs keep their points, and
    // one with a picked picture, so it comes back with it.
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  { tableName: 'rooms', timestamps: true },
)

module.exports = Room
