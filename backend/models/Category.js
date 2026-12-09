const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const { nameField } = require("./fields");

// A label for grouping tasks, e.g. "Bathroom" or "Meals". Each group has its own list.
const Category = sequelize.define(
  "Category",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: nameField("name", "Category name", 50),
  },
  {
    tableName: "categories",
    timestamps: true,
    indexes: [
      { name: "categories_group_name", unique: true, fields: ["groupId", "name"] },
    ],
  },
);

module.exports = Category;
