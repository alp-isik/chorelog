const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')
const { nameField, pointsField } = require('./fields')

const TaskOption = sequelize.define(
  'TaskOption',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    label: nameField('label', 'Option name', 255), // e.g. "Easy", "Push Day"
    // used instead of the task's basePoints when this option is picked, unless
    // followsPoints is true: then it is only the number from when it was made
    points: pointsField('Option points'),
    // worth the same as the kind it is under, or as the chore, also after that
    // one changes (optionPoints in services/points.js)
    followsPoints: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    // set only on the kinds of dinner (data/dinnerKinds.js), so their words and
    // ideas still work after a rename. Never set by a request.
    kindKey: { type: DataTypes.STRING(20), allowNull: true, defaultValue: null },
    // the kind it is under, or null at the top of the list
    parentId: { type: DataTypes.INTEGER, allowNull: true, defaultValue: null },
    // archive flag - an option that has been logged is hidden, not deleted,
    // so its past completions keep their points
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  {
    tableName: 'task_options',
    timestamps: true,
  },
)

module.exports = TaskOption
