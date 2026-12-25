const path = require('node:path')

// Where npm run build in frontend/ puts the app. The Docker image has the same two folders.
module.exports = path.join(__dirname, '../../frontend/dist')
