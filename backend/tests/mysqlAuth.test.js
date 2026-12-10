const mysqlAuthOptions = require("../config/mysqlAuth");

const saved = {
  DB_HOST: process.env.DB_HOST,
  DB_PRIVATE_NETWORK: process.env.DB_PRIVATE_NETWORK,
};

afterEach(() => {
  process.env.DB_HOST = saved.DB_HOST;
  if (saved.DB_PRIVATE_NETWORK === undefined) {
    delete process.env.DB_PRIVATE_NETWORK;
  } else {
    process.env.DB_PRIVATE_NETWORK = saved.DB_PRIVATE_NETWORK;
  }
});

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
