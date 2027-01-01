// A household can hide the points. Every home that is there keeps them in sight.
async function up({ context: sequelize }) {
  const columns = await sequelize.getQueryInterface().describeTable('groups')
  // After a stop right behind the statement, the next start finds the column there.
  if (!('pointsHidden' in columns)) {
    await sequelize.query(
      `ALTER TABLE \`groups\` ADD COLUMN pointsHidden tinyint(1) NOT NULL DEFAULT '0'`,
    )
  }
}

module.exports = { up }
