const { sequelize, Task, TaskOption, TaskCompletion } = require("../models");
const { lockGroup } = require("../services/group");
const AppError = require("../utils/AppError");
const { checkLabelIsFree } = require("../utils/optionLabels");

// Options can only be changed on a task in the user's own group, and
// only on a task that was created with options.
async function findTaskWithOptions(taskId, groupId, transaction) {
  const task = await Task.findOne({
    where: { id: taskId, groupId },
    transaction,
  });

  if (!task) {
    throw new AppError(404, "Task not found.");
  }

  if (!task.hasOptions) {
    throw new AppError(400, "This task does not use options.");
  }

  return task;
}

// Adding or changing an option runs in a transaction that first locks the
// household row, like the member changes in services/group.js. Two at the
// same time then run one after the other, so the second one sees the name
// the first one saved. Logs never lock the household, so they don't wait.

// POST /api/tasks/:id/options
// Admin only. The name must differ from the task's other options.
async function addOption(req, res) {
  const option = await sequelize.transaction(async (t) => {
    await lockGroup(req.user.groupId, t);
    const task = await findTaskWithOptions(req.params.id, req.user.groupId, t);
    const options = await TaskOption.findAll({
      where: { taskId: task.id },
      transaction: t,
    });
    checkLabelIsFree(req.body.label, options);

    return TaskOption.create(
      { taskId: task.id, label: req.body.label, points: req.body.points },
      { transaction: t },
    );
  });

  res.status(201).json({ option });
}

// PATCH /api/tasks/:id/options/:optionId
// Admin only. Change the label or the points, or bring an archived
// option back with isActive: true. A new name must differ from the task's
// other options.
async function updateOption(req, res) {
  const option = await sequelize.transaction(async (t) => {
    await lockGroup(req.user.groupId, t);
    const task = await findTaskWithOptions(req.params.id, req.user.groupId, t);
    const options = await TaskOption.findAll({
      where: { taskId: task.id },
      transaction: t,
    });
    const optionId = Number(req.params.optionId);
    const option = options.find((opt) => opt.id === optionId);
    if (!option) {
      throw new AppError(404, "Option not found on this task.");
    }

    if (req.body.label !== undefined) {
      const otherOptions = options.filter((opt) => opt.id !== option.id);
      checkLabelIsFree(req.body.label, otherOptions);
    }

    ["label", "points"].forEach((field) => {
      if (req.body[field] !== undefined) {
        option[field] = req.body[field];
      }
    });

    // Archiving goes through the delete route, which checks the rules.
    if (req.body.isActive !== undefined && req.body.isActive !== true) {
      throw new AppError(
        400,
        "isActive can only be set to true here. Use DELETE to archive an option.",
      );
    }
    if (req.body.isActive === true) {
      option.isActive = true;
    }

    return option.save({ transaction: t });
  });

  res.json({ option });
}

// DELETE /api/tasks/:id/options/:optionId
// Admin only. An option that was never logged is really deleted. One that
// has been logged is archived instead, because its completions need it for
// their points. The task must keep at least one active option.
async function deleteOption(req, res) {
  const task = await findTaskWithOptions(req.params.id, req.user.groupId);
  const optionId = Number(req.params.optionId);

  // The checks and the change happen in one transaction that locks all
  // options of the task. Two deletes at the same time then run one after
  // the other, so the second one sees the first and the last option stays.
  const result = await sequelize.transaction(async (t) => {
    const options = await TaskOption.findAll({
      where: { taskId: task.id },
      lock: true, // SELECT ... FOR UPDATE: other transactions wait for these rows
      transaction: t,
    });

    const option = options.find((opt) => opt.id === optionId);
    if (!option) {
      throw new AppError(404, "Option not found on this task.");
    }

    const otherActiveOptions = options.filter(
      (opt) => opt.isActive && opt.id !== option.id,
    );
    if (otherActiveOptions.length === 0) {
      throw new AppError(
        400,
        "A task with options needs at least one active option.",
      );
    }

    const timesLogged = await TaskCompletion.count({
      where: { selectedOptionId: option.id },
      transaction: t,
    });

    if (timesLogged > 0) {
      option.isActive = false;
      await option.save({ transaction: t });
      return { option, archived: true };
    }

    await option.destroy({ transaction: t });
    return { option, archived: false };
  });

  if (result.archived) {
    return res.json({
      message: `"${result.option.label}" has been archived. Its logged completions are kept.`,
      option: result.option,
    });
  }

  res.json({ message: `"${result.option.label}" has been deleted.` });
}

module.exports = { addOption, updateOption, deleteOption };
