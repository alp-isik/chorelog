const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Task = sequelize.define(
  "Task",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING, allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },

    // Used directly unless hasOptions is true, in which case this is unused
    // filler (0) - the chosen TaskOption's points are used instead.
    basePoints: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: { min: 0 },
    },

    priority: {
      type: DataTypes.ENUM("low", "medium", "high"),
      allowNull: false,
      defaultValue: "low",
      // ENUM alone lets a wrong value reach MySQL and come back as a 500
      validate: { isIn: [["low", "medium", "high"]] },
    },

    hasOptions: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },

    requiresComment: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }, // archive flag, not a real delete
  },
  {
    tableName: "tasks",
    timestamps: true,
  },
);

const PRIORITY_MULTIPLIERS = { low: 1, medium: 2, high: 3 };

module.exports = Task;
module.exports.PRIORITY_MULTIPLIERS = PRIORITY_MULTIPLIERS;
