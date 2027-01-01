// When a trial household is deleted. NULL for a real one.
async function up({ context: sequelize }) {
  await sequelize.query('ALTER TABLE `groups` ADD COLUMN trialEndsAt datetime DEFAULT NULL')
}

module.exports = { up }
