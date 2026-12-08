const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const User = sequelize.define(
  "User",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    username: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { notEmpty: true, len: [1, 30] },
    }, // display name, freely changeable, not unique
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { isEmail: true },
    },
    passwordHash: { type: DataTypes.STRING, allowNull: false },
    // The role in the household. null when the user is not in one.
    // A household has exactly one owner, who can't be removed or demoted.
    role: {
      type: DataTypes.ENUM("owner", "admin", "member"),
      allowNull: true,
      defaultValue: null,
    },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }, // archive flag - deleting the row would wipe the user's completions
  },
  {
    tableName: "users",
    timestamps: true,
    // The password hash is left out of every query unless it is asked
    // for with User.scope("withPassword").
    defaultScope: { attributes: { exclude: ["passwordHash"] } },
    scopes: { withPassword: {} },
    // Unique email as a named index. `unique: true` on the column made
    // sync({ alter: true }) add another copy of the index on every start.
    indexes: [{ name: "users_email", unique: true, fields: ["email"] }],
  },
);

module.exports = User;
