const jwt = require("jsonwebtoken");
const { User } = require("../models");
const { isAdminRole, ADMIN_ONLY, OWNER_ONLY } = require("../utils/roles");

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

  // Read from the DB, so the household and the role are always current.
  const user = await User.findByPk(decoded.id);
  // An older token version: the password was changed since this login.
  if (!user || !user.isActive || decoded.ver !== user.tokenVersion) {
    return res.status(401).json({ error: "Invalid or expired token." });
  }

  req.user = { id: user.id, groupId: user.groupId, role: user.role };
  next();
}

function requireGroup(req, res, next) {
  if (!req.user.groupId) {
    return res
      .status(403)
      .json({ error: "Create or join a household first." });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!isAdminRole(req.user.role)) {
    return res.status(403).json({ error: ADMIN_ONLY });
  }
  next();
}

function requireOwner(req, res, next) {
  if (req.user.role !== "owner") {
    return res.status(403).json({ error: OWNER_ONLY });
  }
  next();
}

module.exports = { verifyToken, requireGroup, requireAdmin, requireOwner };
