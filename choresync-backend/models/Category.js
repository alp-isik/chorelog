const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

// A label for grouping tasks, e.g. "Bathroom" or "Meals". Each group has its own list.
const Category = sequelize.define(
  "Category",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { notEmpty: true, len: [1, 50] },
    },
  },
  {
    tableName: "categories",
    timestamps: true,
    // The same name can't exist twice in one group.
    indexes: [
      { name: "categories_group_name", unique: true, fields: ["groupId", "name"] },
    ],
  },
);

module.exports = Category;
