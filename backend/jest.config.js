module.exports = {
  testEnvironment: 'node',
  // Runs once before everything: creates and empties the test database.
  globalSetup: './tests/setup/globalSetup.js',
  // Runs once after everything: lets the next run use it.
  globalTeardown: './tests/setup/globalTeardown.js',
  // Runs before each test file loads: points the app at the test database.
  setupFiles: ['./tests/setup/testEnv.js'],
  // Runs inside each test file: closes the database connection at the end.
  setupFilesAfterEnv: ['./tests/setup/closeDatabase.js'],
}
