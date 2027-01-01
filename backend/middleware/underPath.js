// For an app under a path of a domain, like https://alp.example/chorelog. It takes the path off the
// address of a request, so the code after it works as on a domain of its own. The proxy in front of
// the server must send the path on.

// appPath: "/chorelog", or "" when the app has the whole domain.
function underPath(appPath) {
  return (req, res, next) => {
    const [address] = req.url.split('?')
    // The app starts with a slash at the end, as the files and the icon on a phone do.
    if (appPath && address === appPath) {
      return res.redirect(`${appPath}/${req.url.slice(appPath.length)}`)
    }
    if (address.startsWith(`${appPath}/`)) {
      req.url = req.url.slice(appPath.length)
      return next()
    }
    // The health check of a host asks the server itself, not through the proxy.
    if (address === '/api/health') {
      return next()
    }
    // Not the app: with a proxy that takes the path off, it would be a white page.
    res.status(404).json({
      error: `ChoreLog is at ${appPath}/. A proxy in front of it must send this path on.`,
    })
  }
}

module.exports = underPath
