const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

// Covers Easy/Medium/Heavy tiers, Push/Pull/Cardio gym days, or any
// "pick one before logging" scenario — one system, reused everywhere.
const TaskOption = sequelize.define(
  "TaskOption",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    label: { type: DataTypes.STRING, allowNull: false },

    // If set, replaces the parent Task's basePoints when chosen.
    // If null, this option is purely informational (task's basePoints applies as-is).
    pointsOverride: { type: DataTypes.INTEGER, allowNull: true },

    displayOrder: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
  },
  {
    tableName: "task_options",
    timestamps: true,
  },
);

module.exports = TaskOption;
