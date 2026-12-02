const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const TaskOption = sequelize.define(
  "TaskOption",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    label: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { notEmpty: true },
    }, // e.g. "Easy", "Push Day"
    // used instead of the task's basePoints when this option is picked
    points: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: { min: 0 },
    },
    // archive flag - an option that has been logged is hidden, not deleted,
    // so its past completions keep their points
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  {
    tableName: "task_options",
    timestamps: true,
  },
);

module.exports = TaskOption;
