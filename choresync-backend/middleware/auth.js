const jwt = require("jsonwebtoken");

// Verifies the JWT sent in the Authorization header and attaches
// the decoded user info to req.user for later routes to use.
function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "No token provided." });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // { id, groupId, role }
    next();
  } catch (error) {
    return res.status(401).json({ error: "Invalid or expired token." });
  }
}

// Use after verifyToken on routes only admins should reach
// (create/archive/reactivate tasks, add TaskOptions, etc.)
function requireAdmin(req, res, next) {
  if (req.user.role !== "admin") {
    return res.status(403).json({ error: "Admin access required." });
  }
  next();
}

module.exports = { verifyToken, requireAdmin };
