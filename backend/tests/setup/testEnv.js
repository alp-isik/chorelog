// Tests never touch the development database. The name is set here, before
// the app loads, and .env does not override a value that is already set.
process.env.NODE_ENV = "test";
process.env.DB_NAME = "choresync_test";
// The tests register hundreds of users from one address.
// tests/rateLimits.test.js and tests/loginAddressLimit.test.js turn the
// limits back on.
process.env.RATE_LIMITS = "off";
