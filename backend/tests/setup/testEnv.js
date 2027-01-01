// Tests never touch the development database. The name is set here, before
// the app loads, and .env does not override a value that is already set.
process.env.NODE_ENV = 'test'
process.env.DB_NAME = 'chorelog_test'
// Not the build that is in frontend/dist at this moment: tests/builtApp/ has a small one.
process.env.API_ONLY = 'true'
// The tests register hundreds of users from one address.
// tests/rateLimits.test.js and tests/loginAddressLimit.test.js turn the
// limits back on.
process.env.RATE_LIMITS = 'off'
// Never a real mail, whatever .env has.
for (const name of ['MAIL_API_KEY', 'MAIL_PROJECT_ID', 'MAIL_FROM', 'APP_URL']) {
  process.env[name] = ''
}
