const express = require("express");
const cors = require("cors");
require("./config/env");

const { sequelize } = require("./models");
const authRoutes = require("./routes/auth");
const categoryRoutes = require("./routes/category");
const taskRoutes = require("./routes/task");
const completionRoutes = require("./routes/completion");
const groupRoutes = require("./routes/group");
const { health } = require("./controllers/health");
const errorHandler = require("./middleware/errorHandler");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
// Express 5 leaves req.body undefined when no JSON was sent; controllers expect an object.
app.use((req, res, next) => {
  req.body ??= {};
  next();
});

app.use("/api/auth", authRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/completions", completionRoutes);
app.use("/api/users", groupRoutes);

app.get("/api/health", health);

app.use(errorHandler); // must come after all routes

async function startServer() {
  try {
    await sequelize.authenticate();
    console.log("✅ Database connection established.");

    await sequelize.sync({ alter: true });
    console.log("✅ Models synced to database.");

    app.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("❌ Unable to start server:", error);
  }
}

startServer();
