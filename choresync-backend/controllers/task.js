const { Task, TaskOption, Category } = require("../models");

// A task can only use a category from the user's own group.
async function categoryInGroup(categoryId, groupId) {
  const category = await Category.findOne({
    where: { id: categoryId, groupId },
  });
  return !!category;
}

// Reusable include/order config so every query returns options
// consistently — lowercase alias, correctly sorted by displayOrder.
const optionsInclude = { model: TaskOption, as: "options" };
const optionsOrder = [
  { model: TaskOption, as: "options" },
  "displayOrder",
  "ASC",
];

// POST /api/tasks
// Admin only. If hasOptions is true, expects an `options` array in the body.
async function createTask(req, res) {
  try {
    const {
      name,
      description,
      categoryId,
      basePoints,
      priority,
      hasOptions,
      isStackable,
      frequency,
      cooldown,
      requiresComment,
      options,
    } = req.body;

    if (!name) {
      return res.status(400).json({ error: "Task name is required." });
    }

    if (hasOptions && (!options || options.length === 0)) {
      return res
        .status(400)
        .json({ error: "hasOptions is true but no options were provided." });
    }

    if (!hasOptions && (basePoints === undefined || basePoints === null)) {
      return res.status(400).json({
        error: "basePoints is required when the task has no options.",
      });
    }

    if (categoryId && !(await categoryInGroup(categoryId, req.user.groupId))) {
      return res.status(400).json({ error: "Category not found." });
    }

    const task = await Task.create({
      name,
      description,
      categoryId,
      basePoints: hasOptions ? 0 : basePoints,
      priority,
      hasOptions: !!hasOptions,
      isStackable: !!isStackable,
      frequency,
      cooldown,
      requiresComment: !!requiresComment,
      groupId: req.user.groupId,
      createdByUserId: req.user.id,
    });

    if (hasOptions) {
      const optionRows = options.map((opt, index) => ({
        taskId: task.id,
        label: opt.label,
        points: opt.points,
        displayOrder: index,
      }));
      await TaskOption.bulkCreate(optionRows);
    }

    const fullTask = await Task.findByPk(task.id, {
      include: [optionsInclude],
      order: [optionsOrder],
    });

    res.status(201).json({ task: fullTask });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

// GET /api/tasks
// All group members. Returns only active tasks by default.
async function listTasks(req, res) {
  try {
    const tasks = await Task.findAll({
      where: { groupId: req.user.groupId, isActive: true },
      include: [optionsInclude, { model: Category, as: "category" }],
      order: [
        [{ model: Category, as: "category" }, "name", "ASC"],
        ["name", "ASC"],
        optionsOrder,
      ],
    });

    res.json({ tasks });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

// GET /api/tasks/archived
// Admin only. The "archive view" where reactivate / permanent delete happen.
async function listArchivedTasks(req, res) {
  try {
    const tasks = await Task.findAll({
      where: { groupId: req.user.groupId, isActive: false },
      include: [optionsInclude],
      order: [["updatedAt", "DESC"], optionsOrder],
    });

    res.json({ tasks });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

// PATCH /api/tasks/:id
// Admin only. Edit/rename in place — same task id, history untouched.
async function updateTask(req, res) {
  try {
    const task = await Task.findOne({
      where: { id: req.params.id, groupId: req.user.groupId },
    });

    if (!task) {
      return res.status(404).json({ error: "Task not found." });
    }

    const allowedFields = [
      "name",
      "description",
      "categoryId",
      "basePoints",
      "priority",
      "isStackable",
      "frequency",
      "cooldown",
      "requiresComment",
    ];

    const { categoryId } = req.body;
    if (categoryId && !(await categoryInGroup(categoryId, req.user.groupId))) {
      return res.status(400).json({ error: "Category not found." });
    }

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        task[field] = req.body[field];
      }
    });

    await task.save();

    res.json({ task });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

// PATCH /api/tasks/:id/archive
// Admin only. Soft delete — reversible.
async function archiveTask(req, res) {
  try {
    const task = await Task.findOne({
      where: { id: req.params.id, groupId: req.user.groupId },
    });

    if (!task) {
      return res.status(404).json({ error: "Task not found." });
    }

    task.isActive = false;
    await task.save();

    res.json({ task });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

// PATCH /api/tasks/:id/reactivate
// Admin only.
async function reactivateTask(req, res) {
  try {
    const task = await Task.findOne({
      where: { id: req.params.id, groupId: req.user.groupId },
    });

    if (!task) {
      return res.status(404).json({ error: "Task not found." });
    }

    task.isActive = true;
    await task.save();

    res.json({ task });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

// DELETE /api/tasks/:id
// Admin only. Only allowed on already-archived tasks. Requires the task's
// exact name typed as confirmation in the body.
async function deleteTask(req, res) {
  try {
    const task = await Task.findOne({
      where: { id: req.params.id, groupId: req.user.groupId },
    });

    if (!task) {
      return res.status(404).json({ error: "Task not found." });
    }

    if (task.isActive) {
      return res.status(400).json({
        error: "Task must be archived before it can be permanently deleted.",
      });
    }

    const { confirmName } = req.body;
    if (confirmName !== task.name) {
      return res
        .status(400)
        .json({ error: "Confirmation name does not match task name." });
    }

    await task.destroy(); // cascades to TaskOptions and TaskCompletions

    res.json({ message: `"${task.name}" has been permanently deleted.` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

module.exports = {
  createTask,
  listTasks,
  listArchivedTasks,
  updateTask,
  archiveTask,
  reactivateTask,
  deleteTask,
};
