const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')
const { nameField } = require('./fields')
const { CATEGORY_PICTURES } = require('../utils/categoryPictures')

// A label for grouping tasks, e.g. "Bathroom" or "Meals". Each group has its own list.
const Category = sequelize.define(
  'Category',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: nameField('name', 'Category name', 50),
    // The picture an admin picked. null: the app picks one by the name.
    picture: {
      type: DataTypes.STRING(30),
      allowNull: true,
      defaultValue: null,
      validate: {
        isInLibrary(value) {
          if (value !== null && !CATEGORY_PICTURES.includes(value)) {
            throw new Error('Pick a picture from the library, or none.')
          }
        },
      },
    },
  },
  {
    tableName: 'categories',
    timestamps: true,
    indexes: [{ name: 'categories_group_name', unique: true, fields: ['groupId', 'name'] }],
  },
)

module.exports = Category
