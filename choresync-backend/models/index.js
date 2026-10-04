const sequelize = require("../config/database");

const Group = require("./Group");
const User = require("./User");
const Category = require("./Category");
const Task = require("./Task");
const TaskOption = require("./TaskOption");
const TaskCompletion = require("./TaskCompletion");

Group.hasMany(User, { foreignKey: "groupId", onDelete: "CASCADE" });
User.belongsTo(Group, { foreignKey: "groupId", as: "group" });

Group.hasMany(Task, { foreignKey: "groupId", onDelete: "CASCADE" });
Task.belongsTo(Group, { foreignKey: "groupId", as: "group" });

Group.hasMany(Category, { foreignKey: "groupId", onDelete: "CASCADE" });
Category.belongsTo(Group, { foreignKey: "groupId", as: "group" });

// No cascade here — deleting a category leaves its tasks uncategorized.
Category.hasMany(Task, { foreignKey: "categoryId", onDelete: "SET NULL" });
Task.belongsTo(Category, { foreignKey: "categoryId", as: "category" });

// No cascade here — deleting a user shouldn't wipe every task they created.
User.hasMany(Task, { foreignKey: "createdByUserId" });
Task.belongsTo(User, { foreignKey: "createdByUserId", as: "creator" });

Task.hasMany(TaskOption, {
  foreignKey: "taskId",
  onDelete: "CASCADE",
  as: "options",
});
TaskOption.belongsTo(Task, { foreignKey: "taskId" });

Task.hasMany(TaskCompletion, { foreignKey: "taskId", onDelete: "CASCADE" });
TaskCompletion.belongsTo(Task, { foreignKey: "taskId", as: "task" });

TaskOption.hasMany(TaskCompletion, { foreignKey: "selectedOptionId" }); // nullable — only set when the task hasOptions
TaskCompletion.belongsTo(TaskOption, {
  foreignKey: "selectedOptionId",
  as: "option",
});

User.hasMany(TaskCompletion, { foreignKey: "userId", onDelete: "CASCADE" });
TaskCompletion.belongsTo(User, { foreignKey: "userId", as: "user" });

module.exports = {
  sequelize,
  Group,
  User,
  Category,
  Task,
  TaskOption,
  TaskCompletion,
};
