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
const {
  loginLimit,
  passwordLimit,
  emailLimit,
  signupLimit,
} = require("../middleware/rateLimits");

router.post("/register", signupLimit, register);
router.post("/login", loginLimit, login);
router.get("/me", verifyToken, getMe);
router.patch("/me", verifyToken, updateMe);
router.patch("/password", verifyToken, passwordLimit, changePassword);
router.patch("/email", verifyToken, emailLimit, changeEmail);

module.exports = router;
