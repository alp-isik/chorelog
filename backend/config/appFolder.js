// The folder of the built app, or null when the API runs alone: there is no build, or npm run dev
// started it (nodemonConfig in package.json sets API_ONLY). In development the app comes from Vite,
// and the last build can be old.

const fs = require('node:fs')
const path = require('node:path')

// Where npm run build in frontend/ puts the app. The Docker image has the same two folders.
const folder = path.join(__dirname, '../../frontend/dist')

const hasBuild = fs.existsSync(path.join(folder, 'index.html'))

module.exports = hasBuild && process.env.API_ONLY !== 'true' ? folder : null
