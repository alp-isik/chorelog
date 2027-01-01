const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')
const { nameField } = require('./fields')
const { MAX_NAME } = require('../utils/limits')

// A floor of a home. A home with one floor has none.
const Floor = sequelize.define(
  'Floor',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: nameField('name', 'Floor name', MAX_NAME),
    position: { type: DataTypes.INTEGER, allowNull: false },
    // Archive flag: a removed floor stays as long as a removed room on it does (Room.js), so both
    // come back by their names.
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  { tableName: 'floors', timestamps: true },
)

module.exports = Floor
