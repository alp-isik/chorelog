const completionService = require("../services/completion");

// POST /api/tasks/:taskId/complete
async function completeTask(req, res) {
  const completion = await completionService.logCompletion(
    req.user,
    req.params.taskId,
    req.body,
  );

  res.status(201).json({ completion });
}

// GET /api/completions?days=7
async function listCompletions(req, res) {
  const completions = await completionService.listForGroup(
    req.user.groupId,
    req.query.days,
  );

  res.json({ completions });
}

// GET /api/tasks/:taskId/completions
async function listCompletionsForTask(req, res) {
  const completions = await completionService.listForTask(
    req.user.groupId,
    req.params.taskId,
  );

  res.json({ completions });
}

// DELETE /api/completions/:id
async function deleteCompletion(req, res) {
  await completionService.deleteCompletion(req.user, req.params.id);

  res.json({ message: "Completion deleted." });
}

module.exports = {
  completeTask,
  listCompletions,
  listCompletionsForTask,
  deleteCompletion,
};
