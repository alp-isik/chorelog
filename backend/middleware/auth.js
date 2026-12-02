const jwt = require("jsonwebtoken");
const { User } = require("../models");

async function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "No token provided." });
  }

  const token = authHeader.split(" ")[1];

  // Only a bad token gives 401. The database call is kept out of this
  // try/catch: a database error goes to the error handler (503 if it is down).
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return res.status(401).json({ error: "Invalid or expired token." });
  }

  // Always fetched fresh from the DB, never trusted from the token itself —
  // so role/groupId are correct even if they changed after the token was issued.
  const user = await User.findByPk(decoded.id);
  if (!user || !user.isActive) {
    return res.status(401).json({ error: "Invalid or expired token." });
  }

  req.user = { id: user.id, groupId: user.groupId, role: user.role };
  next();
}

function requireAdmin(req, res, next) {
  if (req.user.role !== "admin") {
    return res.status(403).json({ error: "Admin access required." });
  }
  next();
}

module.exports = { verifyToken, requireAdmin };
