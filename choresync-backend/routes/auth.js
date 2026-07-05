const express = require("express");
const router = express.Router();
const {
  registerGroup,
  register,
  login,
  getMe,
} = require("../controllers/auth");
const { verifyToken } = require("../middleware/auth");

router.post("/register-group", registerGroup);
router.post("/register", register);
router.post("/login", login);
router.get("/me", verifyToken, getMe);

module.exports = router;
