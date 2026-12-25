const app = require('./app')
const { sequelize } = require('./models')
const migrate = require('./config/migrate')
const { keepDeletingOldTrials } = require('./services/trial')
const { canSendMail } = require('./utils/mail')

const PORT = process.env.PORT || 3000

// The secret signs the logins. A short one can be guessed, and who has it can log in as anybody.
// 32 bytes is as long as the signature itself (HS256).
const MIN_SECRET_BYTES = 32

if (Buffer.byteLength(process.env.JWT_SECRET) < MIN_SECRET_BYTES) {
  console.error(`JWT_SECRET in .env is too short: it needs ${MIN_SECRET_BYTES} characters or more.`)
  console.error('.env.example has a command that makes one.')
  process.exit(1)
}

if (!canSendMail) {
  console.warn('No mail settings: a person who forgot their password gets no link.')
  console.warn('.env.example has the SMTP_ values that it needs.')
}

async function startServer() {
  try {
    await sequelize.authenticate()
    console.log('Database connection established.')

    const migrations = await migrate()
    console.log(`Tables up to date. New migrations: ${migrations.join(', ') || 'none'}.`)

    keepDeletingOldTrials()

    // Express 5 passes a failed listen, like a port in use, to this callback.
    app.listen(PORT, (error) => {
      if (error) {
        console.error(`Unable to listen on port ${PORT}:`, error.message)
        process.exit(1)
      }
      console.log(`Server running on http://localhost:${PORT}`)
    })
  } catch (error) {
    console.error('Unable to start server:', error)
    process.exit(1) // 1 tells the shell or a process manager that the start failed
  }
}

startServer()
