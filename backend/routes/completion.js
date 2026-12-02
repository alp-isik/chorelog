const express = require("express");
const router = express.Router();
const {
  listCompletions,
  deleteCompletion,
} = require("../controllers/completion");
const { verifyToken } = require("../middleware/auth");

router.use(verifyToken);

router.get("/", listCompletions);
router.delete("/:id", deleteCompletion);

module.exports = router;
