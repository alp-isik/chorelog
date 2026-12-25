const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const express = require('express')

// Serves the built app: the files that npm run build in frontend/ makes.

// The script in index.html that sets light or dark is the one inline script the browser may run. It
// is allowed by its hash, for the Content-Security-Policy header. A browser reads every line end as
// \n before it makes the hash, so here too: a build on Windows has other ones.
function inlineScriptHashes(folder) {
  const html = fs.readFileSync(path.join(folder, 'index.html'), 'utf8').replace(/\r\n?/g, '\n')
  const inlineScripts = [...html.matchAll(/<script>(.*?)<\/script>/gs)]
  return inlineScripts.map(([, script]) => {
    const hash = crypto.createHash('sha256').update(script).digest('base64')
    return `'sha256-${hash}'`
  })
}

function builtApp(folder) {
  const router = express.Router()

  // These names hold a hash of the content, so a new build has new names: a browser may keep them.
  router.use(
    '/assets',
    express.static(path.join(folder, 'assets'), {
      index: false,
      redirect: false,
      maxAge: '1y',
      immutable: true,
    }),
  )
  // The icons and the manifest keep their names, so the browser asks each time if they changed.
  router.use(express.static(folder, { index: false, redirect: false }))

  // Any other address is a page of the app, like /points: React Router reads it. One with a dot,
  // like /assets/old.js, is a file that is not there, and goes on to the 404.
  router.get('/{*page}', (req, res, next) => {
    if (req.path.includes('.')) {
      return next()
    }
    // no-cache: the browser asks each time if the page changed, so a new build shows at once.
    res.set('Cache-Control', 'no-cache')
    res.sendFile('index.html', { root: folder, cacheControl: false })
  })

  return router
}

module.exports = { builtApp, inlineScriptHashes }
