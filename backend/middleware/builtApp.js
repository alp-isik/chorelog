// Serves the built app: the files that npm run build in frontend/ makes.

const path = require('node:path')
const express = require('express')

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

module.exports = builtApp
