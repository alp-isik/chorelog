// The API for the README pictures. frontend/scripts/readme-pictures.js starts
// it with a moment, like 2026-12-17T19:30:00+01:00, and gets the port as a
// message. It uses its own database, chorelog_readme, and empties it first.
// For this API it is always that moment, and the invite code is always the same,
// so the pictures look the same until the app changes.
const crypto = require('node:crypto')
const { mock } = require('node:test')

process.env.DB_NAME = 'chorelog_readme'
// The pictures come from an app at the root of its address, whatever .env has.
process.env.APP_URL = ''
// They need no mails, and config/env.js wants an APP_URL with these.
for (const name of ['MAIL_API_KEY', 'MAIL_PROJECT_ID', 'MAIL_FROM']) {
  process.env[name] = ''
}
// The script sends a few hundred logs in some seconds.
process.env.RATE_LIMITS = 'off'
// Their logs go back 5 weeks, further than a person can log.
process.env.OLD_LOGS = 'on'
mock.timers.enable({ apis: ['Date'], now: new Date(process.argv[2]) })

// In place of the random letters of an invite code (utils/inviteCode.js): each
// one 7 places after the last.
let place = 3
mock.method(crypto, 'randomInt', (count) => {
  place += 7
  return place % count
})

const MYSQL_PROBLEMS = ['ECONNREFUSED', 'ENOTFOUND', 'ER_ACCESS_DENIED_ERROR']

async function main() {
  const emptyDatabase = require('./emptyDatabase')
  await emptyDatabase()

  const app = require('../app')
  // Port 0: the system picks a free one.
  const server = app.listen(0, (error) => {
    if (error) {
      throw error
    }
    process.send(server.address().port)
  })
}

// The pictures are done, or their script stopped.
process.on('disconnect', () => process.exit())

main().catch((error) => {
  if (MYSQL_PROBLEMS.includes(error.code)) {
    console.error(`MySQL did not let the API in (${error.code}).`)
    console.error('Check that it runs, and the DB_ values in backend/.env.')
  } else {
    console.error(error)
  }
  process.exit(1)
})
