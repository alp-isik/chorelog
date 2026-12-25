// Tests never touch the development database. The name is set here, before
// the app loads, and .env does not override a value that is already set.
process.env.NODE_ENV = 'test'
process.env.DB_NAME = 'chorelog_test'
// The tests register hundreds of users from one address.
// tests/rateLimits.test.js and tests/loginAddressLimit.test.js turn the
// limits back on.
process.env.RATE_LIMITS = 'off'
// Some tests move the clock by hours: their logins must last longer than that.
process.env.JWT_EXPIRES_IN = '7d'
// Never a real mail, whatever .env has.
for (const name of [
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASSWORD',
  'MAIL_FROM',
  'APP_URL',
]) {
  process.env[name] = ''
}
