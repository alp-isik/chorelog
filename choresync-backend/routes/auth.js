const express = require("express");
const router = express.Router();
const {
  registerGroup,
  register,
  login,
  getMe,
  updateMe,
} = require("../controllers/auth");
const { leaveGroup, joinGroup } = require("../controllers/group");
const { verifyToken } = require("../middleware/auth");

router.post("/register-group", registerGroup);
router.post("/register", register);
router.post("/login", login);
router.get("/me", verifyToken, getMe);
router.patch("/me", verifyToken, updateMe);
router.patch("/me/leave-group", verifyToken, leaveGroup);
router.patch("/me/join-group", verifyToken, joinGroup);

module.exports = router;
