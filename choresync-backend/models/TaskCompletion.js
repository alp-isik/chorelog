const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

// No pointsEarned column — points are always calculated live from the
// current Task/TaskOption values. Only the facts of what happened are stored.
const TaskCompletion = sequelize.define(
  "TaskCompletion",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },

    selectedOptionId: { type: DataTypes.INTEGER, allowNull: true },
    quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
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
