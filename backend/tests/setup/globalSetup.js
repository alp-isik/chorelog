const mysql = require("mysql2/promise");
const mysqlAuthOptions = require("../../config/mysqlAuth");

// Runs once before all tests: makes sure the test database exists, then
// drops and recreates every table so each run starts empty.
module.exports = async () => {
  require("./testEnv");
  require("../../config/env");

  const dbName = process.env.DB_NAME;
  if (!dbName.endsWith("_test")) {
    throw new Error(`Refusing to wipe "${dbName}": not a test database.`);
  }

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ...mysqlAuthOptions(),
  });
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
  await connection.end();

  const { sequelize } = require("../../models");
  await sequelize.sync({ force: true });
  await sequelize.close();
};
