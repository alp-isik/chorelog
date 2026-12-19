const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')
const { requestIdField, hideRequestId } = require('./fields')

// No points field here on purpose - points are always calculated live
// from the linked Task/TaskOption, never stored. This table only holds
// the facts of what happened.
const TaskCompletion = sequelize.define(
  'TaskCompletion',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    // How many times it was done, e.g. 3 trash bags. services/completion.js
    // checks it (pickQuantity).
    quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },
    comment: {
      type: DataTypes.TEXT,
      allowNull: true,
      validate: {
        // A MySQL TEXT column holds 65535 bytes. len counts characters, so
        // text with many multi-byte characters is caught by the error handler.
        len: { args: [0, 65535], msg: 'The note is too long (max 64 KB).' },
      },
    },
    completedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    requestId: requestIdField(),
  },
  {
    tableName: 'task_completions',
    timestamps: true,
    defaultScope: hideRequestId,
    // The chore list asks for the last log of each chore and option
    // (services/lastLogs.js): this index answers it without reading the rows.
    indexes: [
      { name: 'task_completions_last_log', fields: ['taskId', 'selectedOptionId', 'completedAt'] },
      {
        name: 'task_completions_request',
        unique: true,
        fields: ['userId', 'taskId', 'requestId'],
      },
    ],
  },
)

module.exports = TaskCompletion
