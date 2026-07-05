const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { sequelize } = require("./models");

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Health check route — just to confirm the server is alive
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "ChoreSync API is running" });
});

// Start server + test DB connection
async function startServer() {
  try {
    await sequelize.authenticate();
    console.log("✅ Database connection established.");

    app.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("❌ Unable to connect to the database:", error);
  }
}

startServer();
