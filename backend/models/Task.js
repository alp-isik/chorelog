const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const nameField = require("./nameField");

const PRIORITIES = ["low", "medium", "high"];

const Task = sequelize.define(
  "Task",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: nameField("Task name", 255),
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
      validate: {
        // A MySQL TEXT column holds 65535 bytes. len counts characters, so
        // text with many multi-byte characters is caught by the error handler.
        len: { args: [0, 65535], msg: "Description is too long (max 64 KB)." },
      },
    },

    // Used directly unless hasOptions is true, in which case this is unused
    // filler (0) - the chosen TaskOption's points are used instead.
    basePoints: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        // 2147483647 is the largest number a MySQL INT column holds.
        isInt: {
          args: [{ min: 0, max: 2147483647 }],
          msg: "basePoints must be a whole number from 0 to 2147483647.",
        },
      },
    },

    priority: {
      type: DataTypes.ENUM(...PRIORITIES),
      allowNull: false,
      defaultValue: "low",
      // ENUM alone lets a wrong value reach MySQL and come back as a 500.
      // Not isIn: it turns ["low"] into "low" and lets a list through.
      validate: {
        isPriority(value) {
          if (!PRIORITIES.includes(value)) {
            throw new Error("priority must be low, medium or high.");
          }
        },
      },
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
