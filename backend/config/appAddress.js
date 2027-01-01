// Where the app stands, from APP_URL: on a domain of its own, or under a path of one, like
// https://alp.example/chorelog.

// The default is the app on a PC.
const APP_URL = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')

// "/chorelog", or "" when the app has the whole domain.
const APP_PATH = new URL(APP_URL).pathname.replace(/\/$/, '')

module.exports = { APP_URL, APP_PATH }
