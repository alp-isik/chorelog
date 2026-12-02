const { Task, TaskOption, TaskCompletion, User } = require("../models");
const AppError = require("../utils/AppError");
const { MAX_INT, toWholeNumber } = require("../utils/wholeNumber");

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

// Every completion is returned with its task, chosen option and who
// logged it. The groupId filter keeps other groups' completions out.
function completionIncludes(groupId) {
  return [
    { model: Task, as: "task", where: { groupId } },
    { model: TaskOption, as: "option" },
    { model: User, as: "user", attributes: ["id", "username"] },
  ];
}

// Required if the task has options, and it must be one of that task's own.
function pickOption(task, selectedOptionId) {
  if (!task.hasOptions) {
    return null;
  }

  if (!selectedOptionId) {
    throw new AppError(400, "This task requires selecting an option.");
  }

  // A number or a text like "5": a frontend <select> sends its value as text.
  const optionId = toWholeNumber(selectedOptionId);
  const option = task.options.find((opt) => opt.id === optionId);
  if (!option) {
    throw new AppError(400, "Selected option does not belong to this task.");
  }

  if (!option.isActive) {
    throw new AppError(400, "This option has been archived.");
  }

  return option;
}

// A number or a text like "2", from 1 to the largest number MySQL can store.
function pickQuantity(quantity) {
  const finalQuantity = toWholeNumber(quantity ?? 1);

  if (finalQuantity === null || finalQuantity < 1 || finalQuantity > MAX_INT) {
    throw new AppError(
      400,
      `quantity must be a whole number from 1 to ${MAX_INT}.`,
    );
  }

  return finalQuantity;
}

// An ISO date, "2026-09-29", or with a time, "2026-09-29T18:30:00Z".
const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?)?$/;
// Older dates are typing mistakes, not chores logged late.
const EARLIEST_DATE = new Date("2000-01-01T00:00:00Z");

// new Date() turns a day that does not exist, like 2026-02-31, into
// one in the next month. This checks that the day exists.
function isRealDay(text) {
  const day = text.slice(0, 10); // "YYYY-MM-DD"
  const parsed = new Date(`${day}T00:00:00Z`);
  if (parsed.toISOString().slice(0, 10) === day) {
    return true;
  }
  return false;
}

// Optional: set the date for a chore that is being logged late.
function pickCompletedAt(completedAt) {
  if (!completedAt) {
    return new Date();
  }

  const message =
    "completedAt must be an ISO date like 2026-09-29, from the year 2000 up to now.";

  // Only text: new Date(5) would be 1970, new Date([2020, 1]) would be 2020.
  if (typeof completedAt !== "string" || !ISO_DATE.test(completedAt)) {
    throw new AppError(400, message);
  }

  const date = new Date(completedAt);
  if (isNaN(date) || !isRealDay(completedAt)) {
    throw new AppError(400, message);
  }

  if (date < EARLIEST_DATE || date > new Date()) {
    throw new AppError(400, message);
  }

  return date;
}

// Any group member can log a completion on any active task in their group.
async function logCompletion(currentUser, taskId, input) {
  const task = await Task.findOne({
    where: { id: taskId, groupId: currentUser.groupId, isActive: true },
    include: [{ model: TaskOption, as: "options" }],
  });

  if (!task) {
    throw new AppError(404, "Task not found or not active.");
  }

  const option = pickOption(task, input.selectedOptionId);

  if (task.requiresComment && !input.comment) {
    throw new AppError(400, "This task requires a comment.");
  }

  const completion = await TaskCompletion.create({
    taskId: task.id,
    userId: currentUser.id,
    selectedOptionId: option ? option.id : null,
    quantity: pickQuantity(input.quantity),
    comment: input.comment || null,
    completedAt: pickCompletedAt(input.completedAt),
  });

  const fullCompletion = await TaskCompletion.findByPk(completion.id, {
    include: completionIncludes(currentUser.groupId),
  });

  return withPoints(fullCompletion);
}

// All completions in the group, most recent first.
async function listForGroup(groupId) {
  const completions = await TaskCompletion.findAll({
    include: completionIncludes(groupId),
    order: [["completedAt", "DESC"]],
  });

  return completions.map(withPoints);
}

// History for one task.
async function listForTask(groupId, taskId) {
  const completions = await TaskCompletion.findAll({
    where: { taskId },
    include: completionIncludes(groupId),
    order: [["completedAt", "DESC"]],
  });

  return completions.map(withPoints);
}

// The person who logged it (or an admin) can undo it, but only same-day —
// this is "oops, misclick," not a way to rewrite history later.
async function deleteCompletion(currentUser, completionId) {
  const completion = await TaskCompletion.findOne({
    where: { id: completionId },
    include: [
      { model: Task, as: "task", where: { groupId: currentUser.groupId } },
    ],
  });

  if (!completion) {
    throw new AppError(404, "Completion not found.");
  }

  const isOwner = completion.userId === currentUser.id;
  const isAdmin = currentUser.role === "admin";
  if (!isOwner && !isAdmin) {
    throw new AppError(403, "You can only delete your own logged completions.");
  }

  // createdAt, not completedAt: a backdated entry can still be undone
  // on the day it was typed in.
  const loggedToday =
    new Date(completion.createdAt).toDateString() === new Date().toDateString();
  if (!loggedToday) {
    throw new AppError(
      400,
      "Completions can only be deleted on the same day they were logged.",
    );
  }

  await completion.destroy();
}

module.exports = {
  logCompletion,
  listForGroup,
  listForTask,
  deleteCompletion,
};
