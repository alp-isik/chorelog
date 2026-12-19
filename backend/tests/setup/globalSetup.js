// Runs once before all tests, so each run starts with an empty test database.
module.exports = async () => {
  require('./testEnv')
  const emptyDatabase = require('../../scripts/emptyDatabase')
  await emptyDatabase()

  const { sequelize } = require('../../models')
  await sequelize.close()
}
