const express = require("express");
const router = express.Router();
const {
  listCompletions,
  deleteCompletion,
} = require("../controllers/completion");
const { verifyToken } = require("../middleware/auth");
const checkId = require("../middleware/checkId");

router.use(verifyToken);
router.param("id", checkId);

router.get("/", listCompletions);
router.delete("/:id", deleteCompletion);

module.exports = router;
