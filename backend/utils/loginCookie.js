const jwt = require('jsonwebtoken')

// The login is a token in a cookie. httpOnly: no script on the page can read it.
const NAME = 'chorelog_login'

const optionsFor = (req) => ({
  httpOnly: true,
  // Only over https. On a PC there is only http, and then the browser would not send it back.
  secure: req.secure,
  // Never sent when another site makes the request. An invite link from a chat still works: the
  // page itself needs no login, and its own requests to the API come from this site.
  sameSite: 'strict',
  // The pages and pictures do not need it.
  path: '/api',
})

// The cookie ends when its token does (JWT_EXPIRES_IN).
function setLoginCookie(req, res, token) {
  const { exp } = jwt.decode(token)
  res.cookie(NAME, token, { ...optionsFor(req), maxAge: exp * 1000 - Date.now() })
}

function clearLoginCookie(req, res) {
  res.clearCookie(NAME, optionsFor(req))
}

// The token, or null. A token has no character that a cookie would encode.
function readLoginCookie(req) {
  const cookies = (req.headers.cookie ?? '').split(/;\s*/)
  const login = cookies.find((cookie) => cookie.startsWith(`${NAME}=`))
  return login?.slice(NAME.length + 1) || null
}

module.exports = { setLoginCookie, clearLoginCookie, readLoginCookie }
