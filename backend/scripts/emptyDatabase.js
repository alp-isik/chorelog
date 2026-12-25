// Drops the database in DB_NAME and makes it again with the migrations, so its
// tables are the real ones and empty. The tests (tests/setup/globalSetup.js) and the
// API for the README pictures (readmeApi.js) start from it. Set DB_NAME first.
const mysql = require('mysql2/promise')
const mysqlAuthOptions = require('../config/mysqlAuth')

// The only databases it may empty: nothing in them is worth keeping.
const THROWAWAY_DATABASES = ['chorelog_test', 'chorelog_readme']

async function emptyDatabase() {
  require('../config/env')

  const dbName = process.env.DB_NAME
  if (!THROWAWAY_DATABASES.includes(dbName)) {
    throw new Error(`Refusing to wipe "${dbName}": it is not a throwaway database.`)
  }

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ...mysqlAuthOptions(),
  })
  await connection.query(`DROP DATABASE IF EXISTS \`${dbName}\``)
  await connection.query(`CREATE DATABASE \`${dbName}\``)
  await connection.end()

  const migrate = require('../config/migrate')
  await migrate()
}

module.exports = emptyDatabase
