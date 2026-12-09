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
const { guessLimit, signupLimit } = require("../middleware/rateLimits");

router.post("/register", signupLimit, register);
router.post("/login", guessLimit, login);
router.get("/me", verifyToken, getMe);
router.patch("/me", verifyToken, updateMe);
router.patch("/password", verifyToken, guessLimit, changePassword);
router.patch("/email", verifyToken, guessLimit, changeEmail);

module.exports = router;
