// Runs once after all tests: the next run may use the test database.
module.exports = async () => {
  const { unlockRun } = require('./runLock')
  await unlockRun()
}
