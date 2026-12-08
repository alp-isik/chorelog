const express = require("express");
const router = express.Router();
const {
  register,
  login,
  getMe,
  updateMe,
  changePassword,
  changeEmail,
} = require("../controllers/auth");
const { verifyToken } = require("../middleware/auth");

router.post("/register", register);
router.post("/login", login);
router.get("/me", verifyToken, getMe);
router.patch("/me", verifyToken, updateMe);
router.patch("/password", verifyToken, changePassword);
router.patch("/email", verifyToken, changeEmail);

module.exports = router;
