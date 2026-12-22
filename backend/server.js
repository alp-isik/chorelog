const app = require('./app')
const { sequelize } = require('./models')
const { giveMissingColors } = require('./services/colors')

const PORT = process.env.PORT || 3000

async function startServer() {
  try {
    await sequelize.authenticate()
    console.log('✅ Database connection established.')

    await sequelize.sync({ alter: true })
    console.log('✅ Models synced to database.')

    await giveMissingColors()

    // Express 5 passes a failed listen, like a port in use, to this callback.
    app.listen(PORT, (error) => {
      if (error) {
        console.error(`❌ Unable to listen on port ${PORT}:`, error.message)
        process.exit(1)
      }
      console.log(`🚀 Server running on http://localhost:${PORT}`)
    })
  } catch (error) {
    console.error('❌ Unable to start server:', error)
    process.exit(1) // 1 tells the shell or a process manager that the start failed
  }
}

startServer()
