const express = require("express");
const router = express.Router();
const {
  createTask,
  listTasks,
  listArchivedTasks,
  updateTask,
  archiveTask,
  reactivateTask,
  deleteTask,
} = require("../controllers/task");
const {
  completeTask,
  listCompletionsForTask,
} = require("../controllers/completion");
const { verifyToken, requireAdmin } = require("../middleware/auth");

router.use(verifyToken);

router.get("/", listTasks);
router.get("/archived", requireAdmin, listArchivedTasks);
router.post("/", requireAdmin, createTask);
router.patch("/:id", requireAdmin, updateTask);
router.patch("/:id/archive", requireAdmin, archiveTask);
router.patch("/:id/reactivate", requireAdmin, reactivateTask);
router.delete("/:id", requireAdmin, deleteTask);

router.post("/:taskId/complete", completeTask);
router.get("/:taskId/completions", listCompletionsForTask);

module.exports = router;
