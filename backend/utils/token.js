const jwt = require('jsonwebtoken')

// The id and the token version only: verifyToken reads the household and
// the role from the database on each request, so a token stays valid when
// they change. A password change and "Log out everywhere" raise the version
// (see User.tokenVersion).
function generateToken(user) {
  return jwt.sign({ id: user.id, ver: user.tokenVersion }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  })
}

module.exports = { generateToken }
