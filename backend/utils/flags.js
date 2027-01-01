const AppError = require('./AppError')

// flags: { name: value }. Each is true, false or not sent. Text like "false" is
// refused, because the code would count it as true.
function checkFlags(flags) {
  for (const [name, value] of Object.entries(flags)) {
    if (value !== undefined && typeof value !== 'boolean') {
      throw new AppError(400, `${name} must be true or false.`)
    }
  }
}

module.exports = { checkFlags }
