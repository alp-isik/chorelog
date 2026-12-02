const { sequelize } = require("../models");
const { name, version } = require("../package.json");

// GET /api/health
// Public, no login needed. Answers 200 when the API and its database both
// work, 503 when the database can't be reached. Shows nothing secret.
async function health(req, res) {
  const startedAt = Date.now();
  let database;

  // try/catch on purpose: a database that is down is the answer here, not an error.
  try {
    await sequelize.authenticate();
    database = { status: "ok", responseMs: Date.now() - startedAt };
  } catch (error) {
    database = { status: "down" };
  }

  const ok = database.status === "ok";

  res.status(ok ? 200 : 503).json({
    status: ok ? "ok" : "degraded",
    service: name,
    version,
    environment: process.env.NODE_ENV || "development",
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    database,
  });
}

module.exports = { health };
