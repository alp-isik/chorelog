const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const TaskOption = sequelize.define(
  "TaskOption",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    label: { type: DataTypes.STRING, allowNull: false }, // e.g. "Easy", "Push Day"
    points: { type: DataTypes.INTEGER, allowNull: false }, // used instead of the task's basePoints when this option is picked
    displayOrder: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    }, // UI ordering only, no effect on points
  },
  {
    tableName: "task_options",
    timestamps: true,
  },
);

module.exports = TaskOption;
