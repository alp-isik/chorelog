// The link for a forgotten password: the hash of its token, and when it ends. NULL: no link.
async function up({ context: sequelize }) {
  await sequelize.query(
    `ALTER TABLE users
       ADD COLUMN resetTokenHash varchar(64) DEFAULT NULL,
       ADD COLUMN resetEndsAt datetime DEFAULT NULL,
       ADD UNIQUE INDEX users_reset_token (resetTokenHash)`,
  )
}

module.exports = { up }
