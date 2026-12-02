const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const TaskOption = sequelize.define(
  "TaskOption",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    label: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: true,
        len: { args: [1, 255], msg: "Option label must be 1 to 255 characters." },
      },
    }, // e.g. "Easy", "Push Day"
    // used instead of the task's basePoints when this option is picked
    points: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        // 2147483647 is the largest number a MySQL INT column holds.
        isInt: {
          args: [{ min: 0, max: 2147483647 }],
          msg: "points must be a whole number from 0 to 2147483647.",
        },
      },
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
