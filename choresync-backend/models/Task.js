const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Task = sequelize.define(
  "Task",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING, allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },

    // Freeform grouping — usually a room ("Bathroom"), sometimes not ("Fitness")
    category: { type: DataTypes.STRING, allowNull: true },

    // Real chore vs. personal habit-task — for filtering/stats only
    taskType: {
      type: DataTypes.ENUM("chore", "personal", "errand", "other"),
      allowNull: false,
      defaultValue: "chore",
    },

    // Effort — used directly unless the chosen TaskOption overrides it
    basePoints: { type: DataTypes.INTEGER, allowNull: false },

    // Importance multiplier tier
    priority: {
      type: DataTypes.ENUM("low", "medium", "high"),
      allowNull: false,
      defaultValue: "medium",
    },

    // Optional suggested assignee — not exclusive; anyone can still complete it
    assignedUserId: { type: DataTypes.INTEGER, allowNull: true },

    // If true, completions can log quantity > 1 (e.g. 3 loads of laundry in one log)
    isStackable: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },

    // If true, a TaskOption must be selected when logging this task
    // (e.g. Push/Pull/Cardio, or Easy/Medium/Heavy)
    hasOptions: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },

    repeatIntervalSeconds: { type: DataTypes.INTEGER, allowNull: true },
    minimumIntervalSeconds: { type: DataTypes.INTEGER, allowNull: true },
    requiresComment: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },

    // Doubles as the archive flag — false = "deleted" (soft), true = active/reactivated.
    // Never actually removed from the DB, so history always stays intact.
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  {
    tableName: "tasks",
    timestamps: true,
  },
);

const PRIORITY_MULTIPLIERS = {
  low: 1,
  medium: 2,
  high: 3,
};

module.exports = Task;
module.exports.PRIORITY_MULTIPLIERS = PRIORITY_MULTIPLIERS;
