const AppError = require("../utils/AppError");

// Clear text for "that already exists" errors, by the unique index that was hit.
const DUPLICATE_MESSAGES = {
  users_email: "That email is already registered.",
  categories_group_name: "A category with that name already exists.",
};

// Runs when any route throws. Express 5 sends errors from async
// handlers here automatically, so controllers don't need try/catch.
function errorHandler(error, req, res, next) {
  if (error instanceof AppError) {
    return res.status(error.status).json({ error: error.message });
  }

  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Request body is not valid JSON." });
  }

  if (error.name === "SequelizeUniqueConstraintError") {
    // MySQL reports the index as "table.index_name"
    const index = Object.keys(error.fields)[0].split(".").pop();
    return res.status(409).json({
      error: DUPLICATE_MESSAGES[index] || "That value already exists.",
    });
  }

  if (error.name === "SequelizeValidationError") {
    return res.status(400).json({ error: error.message });
  }

  console.error(error);
  res.status(500).json({ error: "Something went wrong." });
}

module.exports = errorHandler;
