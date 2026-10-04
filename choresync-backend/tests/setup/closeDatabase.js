const { sequelize } = require("../../models");

// Without this, the open connection keeps Jest from finishing.
afterAll(async () => {
  await sequelize.close();
});
