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
    role: {
      type: DataTypes.ENUM("admin", "member"),
      allowNull: false,
      defaultValue: "admin", // everyone is admin of their own group by default; joinGroup explicitly sets 'member'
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
