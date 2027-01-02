const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')
const { textField, requestIdField, hideRequestId } = require('./fields')

// A log: who did which chore, and when. No points field on purpose: they are never stored, but
// worked out from the chore and the option on each read (services/points.js).
const Log = sequelize.define(
  'Log',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    // How many times it was done, e.g. 3 trash bags. services/logInput.js checks it.
    quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },
    note: textField('The note'),
    doneAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    // Its rooms were all of the whole home at that moment, also when the home has others now.
    isWholeHome: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    requestId: requestIdField(),
  },
  {
    tableName: 'logs',
    timestamps: true,
    defaultScope: hideRequestId,
    // The chore list asks for the last log of each chore (services/lastLogs.js): this
    // index answers it without reading the rows.
    indexes: [
      { name: 'logs_last_log', fields: ['choreId', 'selectedOptionId', 'doneAt'] },
      {
        name: 'logs_request',
        unique: true,
        fields: ['userId', 'choreId', 'requestId'],
      },
    ],
  },
)

module.exports = Log
