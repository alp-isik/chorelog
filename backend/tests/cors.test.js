const request = require("supertest");

// The app reads CORS_ORIGIN when it loads, so each test loads its own copy.
function loadAppWith(corsOrigin) {
  if (corsOrigin === undefined) {
    delete process.env.CORS_ORIGIN;
  } else {
    process.env.CORS_ORIGIN = corsOrigin;
  }
  let app;
  jest.isolateModules(() => {
    app = require("../app");
  });
  return app;
}

// What a browser asks before it sends a login from another site.
function askFrom(app, origin) {
  return request(app)
    .options("/api/auth/login")
    .set("Origin", origin)
    .set("Access-Control-Request-Method", "POST");
}

afterEach(() => {
  delete process.env.CORS_ORIGIN;
});

test("without CORS_ORIGIN, no other site may call the API from a browser", async () => {
  const app = loadAppWith(undefined);

  const res = await askFrom(app, "https://other-site.example");

  expect(res.headers["access-control-allow-origin"]).toBeUndefined();
});

test("with CORS_ORIGIN, only the frontend's address may call the API", async () => {
  const app = loadAppWith("https://chorelog.example");

  const fromFrontend = await askFrom(app, "https://chorelog.example");
  const fromOther = await askFrom(app, "https://other-site.example");

  expect(fromFrontend.headers["access-control-allow-origin"]).toBe(
    "https://chorelog.example",
  );
  expect(fromOther.headers["access-control-allow-origin"]).not.toBe(
    "https://other-site.example",
  );
});
