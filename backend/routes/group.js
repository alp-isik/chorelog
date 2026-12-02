const express = require("express");
const router = express.Router();
const { removeFromGroup, updateRole } = require("../controllers/group");
const { verifyToken, requireAdmin } = require("../middleware/auth");
const checkId = require("../middleware/checkId");

router.use(verifyToken);
router.param("id", checkId);

router.patch("/:id/remove-from-group", requireAdmin, removeFromGroup);
router.patch("/:id/role", requireAdmin, updateRole);

module.exports = router;
