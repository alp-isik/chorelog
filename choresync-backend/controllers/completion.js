const { Task, TaskOption, TaskCompletion, User } = require("../models");

const PRIORITY_MULTIPLIERS = Task.PRIORITY_MULTIPLIERS;

// The single source of truth for point math — used everywhere a
// completion's points need to be shown. Never stored, always computed here.
function calculatePoints(task, option, quantity) {
  const base = task.hasOptions ? option.points : task.basePoints;
  return base * PRIORITY_MULTIPLIERS[task.priority] * quantity;
}

// Attaches a computed `pointsEarned` field onto a completion's JSON output,
// without ever writing it to the database.
function withPoints(completion) {
  const json = completion.toJSON();
  json.pointsEarned = calculatePoints(json.task, json.option, json.quantity);
  return json;
}

// POST /api/tasks/:taskId/complete
// Any group member can log a completion on any task in their group.
async function completeTask(req, res) {
  try {
    const task = await Task.findOne({
      where: {
        id: req.params.taskId,
        groupId: req.user.groupId,
        isActive: true,
      },
      include: [{ model: TaskOption, as: "options" }],
    });

    if (!task) {
      return res.status(404).json({ error: "Task not found or not active." });
    }

    const { selectedOptionId, quantity, comment } = req.body;

    // Options: required if hasOptions, must belong to this task
    let selectedOption = null;
    if (task.hasOptions) {
      if (!selectedOptionId) {
        return res
          .status(400)
          .json({ error: "This task requires selecting an option." });
      }
      selectedOption = task.options.find((opt) => opt.id === selectedOptionId);
      if (!selectedOption) {
        return res
          .status(400)
          .json({ error: "Selected option does not belong to this task." });
      }
    }

    // Comment: required if the task demands it
    if (task.requiresComment && !comment) {
      return res.status(400).json({ error: "This task requires a comment." });
    }

    // Quantity: only allowed above 1 if the task is stackable
    const finalQuantity = quantity || 1;
    if (!task.isStackable && finalQuantity !== 1) {
      return res
        .status(400)
        .json({ error: "This task is not stackable — quantity must be 1." });
    }

    // Cooldown: check the most recent completion of this task, by anyone in the group
    if (task.cooldown) {
      const lastCompletion = await TaskCompletion.findOne({
        where: { taskId: task.id },
        order: [["completedAt", "DESC"]],
      });

      if (lastCompletion) {
        const secondsSinceLast =
          (Date.now() - new Date(lastCompletion.completedAt).getTime()) / 1000;
        if (secondsSinceLast < task.cooldown) {
          const secondsRemaining = Math.ceil(task.cooldown - secondsSinceLast);
          return res.status(400).json({
            error: `This task is on cooldown. Try again in ${secondsRemaining} seconds.`,
          });
        }
      }
    }

    const completion = await TaskCompletion.create({
      taskId: task.id,
      userId: req.user.id,
      selectedOptionId: selectedOption ? selectedOption.id : null,
      quantity: finalQuantity,
      comment: comment || null,
    });

    const fullCompletion = await TaskCompletion.findByPk(completion.id, {
      include: [
        { model: Task, as: "task" },
        { model: TaskOption, as: "option" },
        { model: User, as: "user", attributes: ["id", "username"] },
      ],
    });

    res.status(201).json({ completion: withPoints(fullCompletion) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

// GET /api/completions
// All completions for the requester's group, most recent first.
async function listCompletions(req, res) {
  try {
    const completions = await TaskCompletion.findAll({
      include: [
        { model: Task, as: "task", where: { groupId: req.user.groupId } },
        { model: TaskOption, as: "option" },
        { model: User, as: "user", attributes: ["id", "username"] },
      ],
      order: [["completedAt", "DESC"]],
    });

    res.json({ completions: completions.map(withPoints) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

// GET /api/tasks/:taskId/completions
// History for one specific task.
async function listCompletionsForTask(req, res) {
  try {
    const completions = await TaskCompletion.findAll({
      where: { taskId: req.params.taskId },
      include: [
        { model: Task, as: "task", where: { groupId: req.user.groupId } },
        { model: TaskOption, as: "option" },
        { model: User, as: "user", attributes: ["id", "username"] },
      ],
      order: [["completedAt", "DESC"]],
    });

    res.json({ completions: completions.map(withPoints) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

// DELETE /api/completions/:id
// The person who logged it (or an admin) can undo it, but only same-day —
// this is "oops, misclick," not a way to rewrite history later.
async function deleteCompletion(req, res) {
  try {
    const completion = await TaskCompletion.findOne({
      where: { id: req.params.id },
      include: [
        { model: Task, as: "task", where: { groupId: req.user.groupId } },
      ],
    });

    if (!completion) {
      return res.status(404).json({ error: "Completion not found." });
    }

    const isOwner = completion.userId === req.user.id;
    const isAdmin = req.user.role === "admin";
    if (!isOwner && !isAdmin) {
      return res
        .status(403)
        .json({ error: "You can only delete your own logged completions." });
    }

    const completedToday =
      new Date(completion.completedAt).toDateString() ===
      new Date().toDateString();
    if (!completedToday) {
      return res.status(400).json({
        error:
          "Completions can only be deleted on the same day they were logged.",
      });
    }

    await completion.destroy();

    res.json({ message: "Completion deleted." });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

module.exports = {
  completeTask,
  listCompletions,
  listCompletionsForTask,
  deleteCompletion,
};
