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
  addOption,
  updateOption,
  deleteOption,
} = require("../controllers/taskOption");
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

router.post("/:id/options", requireAdmin, addOption);
router.patch("/:id/options/:optionId", requireAdmin, updateOption);
router.delete("/:id/options/:optionId", requireAdmin, deleteOption);

router.post("/:taskId/complete", completeTask);
router.get("/:taskId/completions", listCompletionsForTask);

module.exports = router;
