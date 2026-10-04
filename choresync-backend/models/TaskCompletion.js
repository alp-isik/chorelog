const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

// No points field here on purpose - points are always calculated live
// from the linked Task/TaskOption, never stored. This table only holds
// the facts of what happened.
const TaskCompletion = sequelize.define(
  "TaskCompletion",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    selectedOptionId: { type: DataTypes.INTEGER, allowNull: true }, // only set when the task hasOptions
    quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 }, // how many times it was done, e.g. 3 trash bags
    comment: { type: DataTypes.TEXT, allowNull: true },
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
