// An error that carries the HTTP status to answer with. Services throw
// these; middleware/errorHandler.js turns them into the response.
class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = AppError;
