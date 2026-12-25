// The browser sends the login cookie by itself, so another site could try to make a change in the
// name of a visitor. This lets a change through only when it comes from our own pages.

const READS = ['GET', 'HEAD', 'OPTIONS']

function isFromOwnSite(req) {
  // Browsers say it themselves, and no page can change it. Not over http on a home network.
  const site = req.get('Sec-Fetch-Site')
  if (site) {
    return site === 'same-origin'
  }
  // A browser always sends Origin with a change. No Origin: a script or a test, which has no
  // cookies of somebody else.
  const origin = req.get('Origin')
  if (!origin) {
    return true
  }
  return URL.canParse(origin) && new URL(origin).host === req.host
}

function ownSiteOnly(req, res, next) {
  if (READS.includes(req.method) || isFromOwnSite(req)) {
    return next()
  }
  res.status(403).json({ error: 'This change came from another site.' })
}

module.exports = ownSiteOnly
