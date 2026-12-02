const { app, request, newUser, as } = require("./helpers");

describe("register", () => {
  test("creates the user as admin of a new one-person group", async () => {
    const res = await request(app).post("/api/auth/register").send({
      username: "alp",
      email: `register-${Date.now()}@test.com`,
      password: "test1234",
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.role).toBe("admin");
    expect(res.body.group.name).toBe("alp's Group");
  });

  test("never returns the password hash", async () => {
    const res = await request(app).post("/api/auth/register").send({
      username: "alp",
      email: `hash-${Date.now()}@test.com`,
      password: "test1234",
    });

    expect(JSON.stringify(res.body)).not.toContain("passwordHash");
  });

  test("rejects an email that is already registered", async () => {
    const user = await newUser();

    const res = await request(app)
      .post("/api/auth/register")
      .send({ username: "other", email: user.email, password: "test1234" });

    expect(res.status).toBe(409);
    expect(res.body.error).toBe("That email is already registered.");
  });

  test("allows two users with the same username", async () => {
    const first = await newUser("sameName");
    const second = await newUser("sameName");

    expect(first.id).not.toBe(second.id);
  });

  test("rejects an invalid email", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ username: "alp", email: "not-an-email", password: "test1234" });

    expect(res.status).toBe(400);
  });

  test("rejects missing fields", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ username: "alp" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Missing required fields.");
  });

  test("rejects a request with no body", async () => {
    const res = await request(app).post("/api/auth/register");

    expect(res.status).toBe(400);
  });

  test("rejects a password that is not text", async () => {
    for (const password of [12345, { a: 1 }]) {
      const res = await request(app).post("/api/auth/register").send({
        username: "alp",
        email: `type-${Date.now()}@test.com`,
        password,
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Email and password must be text.");
    }
  });
});

describe("login", () => {
  test("returns a token for the right password", async () => {
    const user = await newUser();

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: user.email, password: user.password });

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.groupId).toBe(user.groupId);
    expect(JSON.stringify(res.body)).not.toContain("passwordHash");
  });

  test("rejects the wrong password", async () => {
    const user = await newUser();

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: user.email, password: "wrong" });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Invalid credentials.");
  });

  test("rejects an unknown email with the same message", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@test.com", password: "test1234" });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Invalid credentials.");
  });

  test("answers 400 for a body that is not valid JSON", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send('{"email": broken');

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Request body is not valid JSON.");
  });

  test("email and password must be text", async () => {
    const user = await newUser();

    // An array or an object as email could try one password on several accounts.
    const bodies = [
      { email: [user.email], password: user.password },
      { email: { $ne: "x" }, password: user.password },
      { email: user.email, password: 1234 },
      { email: user.email, password: { a: 1 } },
    ];
    for (const body of bodies) {
      const res = await request(app).post("/api/auth/login").send(body);

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Email and password must be text.");
    }
  });
});

describe("me", () => {
  test("returns the logged-in user with their group", async () => {
    const user = await newUser("alp");

    const res = await as(user).get("/api/auth/me");

    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe("alp");
    expect(res.body.user.group.id).toBe(user.groupId);
    expect(res.body.user).not.toHaveProperty("passwordHash");
  });

  test("needs a token", async () => {
    const res = await request(app).get("/api/auth/me");

    expect(res.status).toBe(401);
  });

  test("rejects a made-up token", async () => {
    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer not-a-real-token");

    expect(res.status).toBe(401);
  });

  test("username can be changed", async () => {
    const user = await newUser();

    const res = await as(user)
      .patch("/api/auth/me")
      .send({ username: "renamed" });

    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe("renamed");
  });

  test("username can't be only spaces", async () => {
    const user = await newUser();

    const res = await as(user).patch("/api/auth/me").send({ username: "   " });

    expect(res.status).toBe(400);
  });

  test("username can't be longer than 30 characters", async () => {
    const user = await newUser();

    const res = await as(user)
      .patch("/api/auth/me")
      .send({ username: "a".repeat(31) });

    expect(res.status).toBe(400);
  });
});
