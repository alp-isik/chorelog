const { app, request } = require("./helpers");

test("health is public and reports the service and its database", async () => {
  const res = await request(app).get("/api/health");

  expect(res.status).toBe(200);
  expect(res.body).toMatchObject({
    status: "ok",
    service: "choresync-backend",
    environment: "test",
    database: { status: "ok" },
  });
  expect(res.body.version).toEqual(expect.any(String));
  expect(res.body.uptimeSeconds).toEqual(expect.any(Number));
});

test("an address that doesn't exist answers 404", async () => {
  const res = await request(app).get("/api/nothing-here");

  expect(res.status).toBe(404);
});
