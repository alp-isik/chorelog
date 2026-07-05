const sequelize = require("../config/database");

const Group = require("./Group");
const User = require("./User");
const Task = require("./Task");
const TaskOption = require("./TaskOption");
const TaskCompletion = require("./TaskCompletion");

// Group <-> User
Group.hasMany(User, { foreignKey: "groupId", onDelete: "CASCADE" });
User.belongsTo(Group, { foreignKey: "groupId", as: "group" });

// Group <-> Task
Group.hasMany(Task, { foreignKey: "groupId", onDelete: "CASCADE" });
Task.belongsTo(Group, { foreignKey: "groupId" });

// Who created the task (admin)
User.hasMany(Task, { foreignKey: "createdByUserId" });
Task.belongsTo(User, { foreignKey: "createdByUserId", as: "creator" });

// Who a task is suggested for — optional, non-exclusive
User.hasMany(Task, { foreignKey: "assignedUserId", as: "assignedTasks" });
Task.belongsTo(User, { foreignKey: "assignedUserId", as: "assignee" });

// Task <-> TaskOption
Task.hasMany(TaskOption, { foreignKey: "taskId", onDelete: "CASCADE" });
TaskOption.belongsTo(Task, { foreignKey: "taskId" });

// Task <-> TaskCompletion
Task.hasMany(TaskCompletion, { foreignKey: "taskId", onDelete: "CASCADE" });
TaskCompletion.belongsTo(Task, { foreignKey: "taskId" });

// Which option was selected when logging (nullable)
TaskOption.hasMany(TaskCompletion, { foreignKey: "selectedOptionId" });
TaskCompletion.belongsTo(TaskOption, { foreignKey: "selectedOptionId" });

// User <-> TaskCompletion ("who did it")
User.hasMany(TaskCompletion, { foreignKey: "userId", onDelete: "CASCADE" });
TaskCompletion.belongsTo(User, { foreignKey: "userId" });

module.exports = { sequelize, Group, User, Task, TaskOption, TaskCompletion };
