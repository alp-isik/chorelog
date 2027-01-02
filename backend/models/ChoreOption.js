const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')
const { nameField, pointsField } = require('./fields')
const { MAX_OPTION_LABEL } = require('../utils/limits')

const ChoreOption = sequelize.define(
  'ChoreOption',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    label: nameField('label', 'Option name', MAX_OPTION_LABEL), // like "Push" or "Carbonara"
    // Count in place of the chore's basePoints when this option is picked. With followsPoints,
    // this is only the number from when the option was made.
    points: pointsField('Option points'),
    // Worth the same as the kind it is under, or as the chore, also after that one changes
    // (optionPoints in services/points.js).
    followsPoints: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    // Only on the kinds of dinner (data/dinnerKinds.js), so their words and ideas still work after
    // a rename. Never set by a request.
    kindKey: { type: DataTypes.STRING(20), allowNull: true, defaultValue: null },
    // The kind it is under. null: at the top of the list.
    parentId: { type: DataTypes.INTEGER, allowNull: true, defaultValue: null },
    // Archive flag: an option that was logged is hidden, not deleted, so its logs keep their points.
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  {
    tableName: 'chore_options',
    timestamps: true,
  },
)

module.exports = ChoreOption
