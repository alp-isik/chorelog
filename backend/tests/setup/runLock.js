// Two test runs at once would empty the test database under each other, such as
// from two copies of the repo. So a run holds a lock in MySQL until it ends, and
// the next one waits for it. MySQL frees the lock when the run is stopped too.
const mysql = require('mysql2/promise')
const mysqlAuthOptions = require('../../config/mysqlAuth')

const LOCK = 'chorelog_test_run'
const MAX_WAIT_SECONDS = 600

let connection

async function takeLock(seconds) {
  const [[row]] = await connection.query('SELECT GET_LOCK(?, ?) AS taken', [LOCK, seconds])
  return row.taken === 1
}

async function lockRun() {
  connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ...mysqlAuthOptions(),
  })
  if (await takeLock(0)) {
    return
  }
  console.log('Another test run uses the test database. This one waits for it.')
  if (!(await takeLock(MAX_WAIT_SECONDS))) {
    await connection.end()
    throw new Error('Another test run held the test database for 10 minutes.')
  }
}

async function unlockRun() {
  await connection.end()
}

module.exports = { lockRun, unlockRun }
