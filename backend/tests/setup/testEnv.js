// Tests never touch the development database. The name is set here, before
// the app loads, and .env does not override a value that is already set.
process.env.NODE_ENV = "test";
process.env.DB_NAME = "choresync_test";
