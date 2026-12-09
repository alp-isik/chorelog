const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

// No points field here on purpose - points are always calculated live
// from the linked Task/TaskOption, never stored. This table only holds
// the facts of what happened.
const TaskCompletion = sequelize.define(
  "TaskCompletion",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    // how many times it was done, e.g. 3 trash bags
    quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
      validate: { min: { args: [1], msg: "The amount must be at least 1." } },
    },
    comment: {
      type: DataTypes.TEXT,
      allowNull: true,
      validate: {
        // A MySQL TEXT column holds 65535 bytes. len counts characters, so
        // text with many multi-byte characters is caught by the error handler.
        len: { args: [0, 65535], msg: "Comment is too long (max 64 KB)." },
      },
    },
    completedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "task_completions",
    timestamps: true,
  },
);

module.exports = TaskCompletion;
