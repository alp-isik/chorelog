const { DataTypes } = require("sequelize");
const { IANAZone } = require("luxon");
const sequelize = require("../config/database");

// A household. People join it with its invite code.
const Group = sequelize.define(
  "Group",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { notEmpty: true, len: [1, 50] },
    },
    // null when the household is closed: the last person has left.
    inviteCode: { type: DataTypes.STRING(8), allowNull: true },
    // Decides when "today" and "this week" start for the household,
    // so everyone sees the same scoreboard, also when one of them travels.
    timeZone: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "UTC",
      validate: {
        isTimeZone(value) {
          if (!IANAZone.isValidZone(value)) {
            throw new Error("timeZone must be a time zone like Europe/Oslo.");
          }
        },
      },
    },
  },
  {
    tableName: "groups",
    timestamps: true,
    indexes: [{ name: "groups_invite_code", unique: true, fields: ["inviteCode"] }],
  },
);

module.exports = Group;
