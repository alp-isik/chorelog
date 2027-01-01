// Starts the API: connects to the database, updates its tables and opens the port. Stops it when the host asks.

const app = require('./app')
const { sequelize } = require('./models')
const migrate = require('./config/migrate')
const { keepDeletingOldTrials } = require('./services/trial')
const { canSendMail } = require('./utils/mail')

const PORT = process.env.PORT || 3000

if (!canSendMail) {
  console.warn('No mail settings: a person who forgot their password gets no link.')
  console.warn('.env.example has the MAIL_ values that it needs.')
}

// Not for 0: that says there is no proxy.
if (process.env.NODE_ENV === 'production' && !process.env.TRUST_PROXY) {
  console.warn('No TRUST_PROXY: behind a proxy, all visitors count as one address for the limits,')
  console.warn(
    'and the login cookie is not only for https. Set the number of proxies, or 0 for none.',
  )
}

// A host sends SIGTERM before it stops the server, such as for a new version. The requests that are on
// their way still get their answer. The host ends a server that takes too long.
function endOnSigterm(server) {
  process.once('SIGTERM', () => {
    console.log('Stopping.')
    server.close(async () => {
      await sequelize.close()
      process.exit(0)
    })
  })
}

async function startServer() {
  try {
    await sequelize.authenticate()
    console.log('Database connection established.')

    const migrations = await migrate()
    console.log(`Tables up to date. New migrations: ${migrations.join(', ') || 'none'}.`)

    keepDeletingOldTrials()

    // Express 5 passes a failed listen, like a port in use, to this callback.
    const server = app.listen(PORT, (error) => {
      if (error) {
        console.error(`Unable to listen on port ${PORT}:`, error.message)
        process.exit(1)
      }
      console.log(`Server running on http://localhost:${PORT}`)
    })
    endOnSigterm(server)
  } catch (error) {
    console.error('Unable to start server:', error)
    process.exit(1)
  }
}

startServer()
