// The security headers of every answer. helmet sets them, for example one that stops other sites
// from showing the app in a frame. The Content-Security-Policy says what a page may load: scripts,
// styles and fonts only from this address.

const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const helmet = require('helmet')

// index.html has one inline script, that sets light or dark, and one inline style, the page color.
// The policy lets a browser use them by the hash of their text. A browser reads every line end as
// \n before it makes the hash, so here too: a build on Windows has other ones.
function inlineHashes(folder) {
  const html = fs.readFileSync(path.join(folder, 'index.html'), 'utf8').replace(/\r\n?/g, '\n')
  const hashesOf = (found) =>
    [...found].map(([, text]) => {
      const hash = crypto.createHash('sha256').update(text).digest('base64')
      return `'sha256-${hash}'`
    })
  return {
    scripts: hashesOf(html.matchAll(/<script>(.*?)<\/script>/gs)),
    styles: hashesOf(html.matchAll(/<style>(.*?)<\/style>/gs)),
  }
}

// appFolder: where the built app is, or null when there is none.
function securityHeaders(appFolder) {
  const inline = appFolder ? inlineHashes(appFolder) : { scripts: [], styles: [] }

  return helmet({
    contentSecurityPolicy: {
      directives: {
        scriptSrc: ["'self'", ...inline.scripts],
        styleSrc: ["'self'", ...inline.styles],
        fontSrc: ["'self'"],
        // Off: it turns every address into https, so the app stays blank on a PC, which has only
        // http. Nothing is lost, as all addresses in the app are on this server.
        upgradeInsecureRequests: null,
      },
    },
  })
}

module.exports = { securityHeaders, inlineHashes }
