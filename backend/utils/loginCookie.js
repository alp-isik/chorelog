// The login: a token in a cookie that no script on the page can read.
//
// "Log out" takes it away, and leaves a second cookie with the id of the login that ended. An answer
// that was still on its way can bring a renewed token of that login: the second cookie stops it.

const { APP_PATH } = require('../config/appAddress')
const { LOGIN_LENGTH, readToken } = require('./token')

const LOGIN = 'chorelog_login'
const LOGGED_OUT = 'chorelog_logged_out'

const DAY_MS = 24 * 60 * 60 * 1000

const optionsFor = (req) => ({
  httpOnly: true,
  // Only over https. On a PC there is only http, and then the browser would not send it back.
  secure: req.secure,
  // Never sent when another site makes the request.
  sameSite: 'strict',
  // Not for the pages, and not for another app on the same domain.
  path: `${APP_PATH}/api`,
})

// An answer has one word on the login, the last one: a log out also passes verifyToken, which may
// have renewed the login. No other code of the API sets a cookie.
function startCookies(res) {
  res.removeHeader('Set-Cookie')
  // Kept by a proxy, it would give the login to somebody else.
  res.set('Cache-Control', 'no-store')
}

// The cookie ends when its token does.
function setLoginCookie(req, res, token) {
  startCookies(res)
  const { exp } = readToken(token)
  res.cookie(LOGIN, token, { ...optionsFor(req), maxAge: exp * 1000 - Date.now() })
}

function clearLoginCookie(req, res) {
  startCookies(res)
  res.clearCookie(LOGIN, optionsFor(req))

  const token = readLoginCookie(req)
  const login = token && readToken(token)
  if (login) {
    // A day more than a token that is renewed at this moment.
    const maxAge = LOGIN_LENGTH * 1000 + DAY_MS
    res.cookie(LOGGED_OUT, login.loginId, { ...optionsFor(req), maxAge })
  }
}

// The value, or null. It needs no decoding: a token and an id have no character that a cookie would
// encode.
function readCookie(req, name) {
  const cookies = (req.headers.cookie ?? '').split(/;\s*/)
  const found = cookies.find((cookie) => cookie.startsWith(`${name}=`))
  return found?.slice(name.length + 1) || null
}

const readLoginCookie = (req) => readCookie(req, LOGIN)

// login: from readToken.
const isLoggedOut = (req, login) => readCookie(req, LOGGED_OUT) === login.loginId

module.exports = { setLoginCookie, clearLoginCookie, readLoginCookie, isLoggedOut }
