const jwt = require("jsonwebtoken");

// Only the id: verifyToken reads the household and the role from the
// database on each request, so a token stays valid when they change.
function generateToken(user) {
  return jwt.sign({ id: user.id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  });
}

module.exports = { generateToken };
