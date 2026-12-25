const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
require('./config/env')

const authRoutes = require('./routes/auth')
const categoryRoutes = require('./routes/category')
const taskRoutes = require('./routes/task')
const completionRoutes = require('./routes/completion')
const groupRoutes = require('./routes/group')
const statsRoutes = require('./routes/stats')
const { health } = require('./controllers/health')
const errorHandler = require('./middleware/errorHandler')
const { apiLimit } = require('./middleware/rateLimits')

// The app itself, without starting it. server.js starts it for real use;
// the tests load this file directly so no port is opened.
const app = express()

// How many proxies of the host stand in front of the API. Each one adds the address it got the
// request from to X-Forwarded-For, so with the right number req.ip is the visitor. With 0 the
// header is ignored: anybody can send one with a made-up address.
app.set('trust proxy', Number(process.env.TRUST_PROXY || 0))

// helmet sets security headers, for example one that stops other sites
// from showing the app in a frame.
app.use(helmet())
// CORS_ORIGIN is the frontend's address, for a deploy where it runs on
// another host. Not set: no other site may call the API from a browser.
// The dev server needs none: its proxy makes the API the same address.
if (process.env.CORS_ORIGIN) {
  app.use(cors({ origin: process.env.CORS_ORIGIN }))
}
app.use('/api', apiLimit)
app.use(express.json())
// Express 5 leaves req.body undefined when no JSON was sent; controllers expect an object.
app.use((req, res, next) => {
  req.body ??= {}
  next()
})

app.use('/api/auth', authRoutes)
app.use('/api/categories', categoryRoutes)
app.use('/api/tasks', taskRoutes)
app.use('/api/completions', completionRoutes)
app.use('/api/group', groupRoutes)
app.use('/api/stats', statsRoutes)

app.get('/api/health', health)

// No route matched the address and method: answer in JSON like every other error.
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found.' })
})

app.use(errorHandler) // must come after all routes

module.exports = app
