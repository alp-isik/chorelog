const { parseId } = require("../utils/wholeNumber");

// Checks an id in the URL, like :id in /api/tasks/:id. Each router adds it
// with router.param("id", checkId), and Express then runs it before every
// route of that router that has the part in its URL.
// A wrong id gives 400 "Invalid id." through the error handler.
function checkId(req, res, next, value) {
  parseId(value);
  next();
}

module.exports = checkId;
