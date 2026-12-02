const express = require("express");
const router = express.Router();
const { removeFromGroup, updateRole } = require("../controllers/group");
const { verifyToken, requireAdmin } = require("../middleware/auth");

router.use(verifyToken);

router.patch("/:id/remove-from-group", requireAdmin, removeFromGroup);
router.patch("/:id/role", requireAdmin, updateRole);

module.exports = router;
