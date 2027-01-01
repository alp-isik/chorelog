// Builds the app without opening a port: server.js starts it, and the tests load it as it is.

// First, as every file below may read a setting.
require('./config/env')

const express = require('express')
const { APP_PATH } = require('./config/appAddress')
const APP_FOLDER = require('./config/appFolder')
const checkBuild = require('./config/checkBuild')
const { health } = require('./controllers/health')
const builtApp = require('./middleware/builtApp')
const errorHandler = require('./middleware/errorHandler')
const ownSiteOnly = require('./middleware/ownSite')
const { apiLimit } = require('./middleware/rateLimits')
const { securityHeaders } = require('./middleware/securityHeaders')
const underPath = require('./middleware/underPath')
const authRoutes = require('./routes/auth')
const categoryRoutes = require('./routes/category')
const completionRoutes = require('./routes/completion')
const dayOffRoutes = require('./routes/dayOff')
const groupRoutes = require('./routes/group')
const roomRoutes = require('./routes/room')
const statsRoutes = require('./routes/stats')
const taskRoutes = require('./routes/task')

if (APP_FOLDER) {
  checkBuild(APP_FOLDER, APP_PATH)
}

const app = express()

// How many proxies of the host stand in front of the API, so req.ip is the real address of a
// visitor. 0 ignores the X-Forwarded-For header: anybody can send one with a made-up address.
app.set('trust proxy', Number(process.env.TRUST_PROXY || 0))

app.use(securityHeaders(APP_FOLDER))
app.use(underPath(APP_PATH))
app.use('/api', apiLimit, ownSiteOnly)
app.use(express.json())
// Express leaves req.body undefined when no JSON was sent; the controllers expect an object.
app.use((req, res, next) => {
  req.body ??= {}
  next()
})

app.get('/api/health', health)
app.use('/api/auth', authRoutes)
app.use('/api/categories', categoryRoutes)
app.use('/api/completions', completionRoutes)
app.use('/api/days-off', dayOffRoutes)
app.use('/api/group', groupRoutes)
app.use('/api/rooms', roomRoutes)
app.use('/api/stats', statsRoutes)
app.use('/api/tasks', taskRoutes)

function notFound(req, res) {
  res.status(404).json({ error: 'Route not found.' })
}

app.use('/api', notFound) // before the app, which answers every other address
if (APP_FOLDER) {
  app.use(builtApp(APP_FOLDER))
}
app.use(notFound)
app.use(errorHandler) // must come last

module.exports = app
