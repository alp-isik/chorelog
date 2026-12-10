const mysqlAuthOptions = require("../config/mysqlAuth");

// Each test file has its own process.env, so the changes stay in this file.

test("a database on this PC may send its public key", () => {
  process.env.DB_HOST = "localhost";
  delete process.env.DB_PRIVATE_NETWORK;

  expect(mysqlAuthOptions().allowPublicKeyRetrieval).toBe(true);
});

test("a database on another host may not, unless DB_PRIVATE_NETWORK is true", () => {
  process.env.DB_HOST = "db";
  delete process.env.DB_PRIVATE_NETWORK;
  expect(mysqlAuthOptions().allowPublicKeyRetrieval).toBe(false);

  process.env.DB_PRIVATE_NETWORK = "false";
  expect(mysqlAuthOptions().allowPublicKeyRetrieval).toBe(false);

  process.env.DB_PRIVATE_NETWORK = "true";
  expect(mysqlAuthOptions().allowPublicKeyRetrieval).toBe(true);
});
