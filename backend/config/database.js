const { Sequelize } = require("sequelize");
require("./env");
const mysqlAuthOptions = require("./mysqlAuth");

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT, // empty: the MySQL default, 3306
    dialect: "mysql",
    dialectOptions: mysqlAuthOptions(),
    logging: false, // set this to console.log if you want to see raw SQL while debugging
  },
);

module.exports = sequelize;
