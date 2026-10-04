// Runs when any route throws. Express 5 sends errors from async
// handlers here automatically, so controllers don't need try/catch.
function errorHandler(error, req, res, next) {
  if (error.name === "SequelizeUniqueConstraintError") {
    return res.status(409).json({ error: error.message });
  }

  if (error.name === "SequelizeValidationError") {
    return res.status(400).json({ error: error.message });
  }

  console.error(error);
  res.status(500).json({ error: "Something went wrong." });
}

module.exports = errorHandler;
