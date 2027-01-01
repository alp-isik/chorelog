// The built app has its own path in every address. With another path than APP_URL has, the browser
// finds no script and the page stays white, so the server does not start.

const fs = require('node:fs')
const path = require('node:path')

// folder: where the built app is. appPath: "/chorelog", or "" for a whole domain.
function checkBuild(folder, appPath) {
  const html = fs.readFileSync(path.join(folder, 'index.html'), 'utf8')
  // The script of the app, like src="/chorelog/assets/index-abc123.js".
  const builtFor = html.match(/ src="([^"]*)\/assets\//)?.[1]
  if (builtFor !== appPath) {
    throw new Error(
      `The app in frontend/dist is built for ${builtFor}/, but APP_URL says ${appPath}/. Build it again with the same APP_URL: docs/setup.md, "Under a path".`,
    )
  }
}

module.exports = checkBuild
