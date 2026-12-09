const bcrypt = require("bcryptjs");
const { app, request, as } = require("./helpers");
const { User } = require("../models");
const { generateToken } = require("../utils/token");

// The other test files run with the limits off. Jest gives each file its own
// copy of the app, so the limits here start at zero. The users are made in the
// database, not with register, so they don't use up the register limit.
process.env.RATE_LIMITS = "on";

let counter = 0;

async function userInDatabase() {
  counter += 1;
  const user = await User.create({
    username: "limits",
    email: `limits-${process.pid}-${Date.now()}-${counter}@test.com`,
    passwordHash: await bcrypt.hash("test1234", 10),
  });
  return { email: user.email, password: "test1234", token: generateToken(user) };
}

const login = (email, password) =>
  request(app).post("/api/auth/login").send({ email, password });

describe("rate limits", () => {
  test("after 10 wrong tries, login and join get 429; right tries don't count", async () => {
    const user = await userInDatabase();

    for (let i = 0; i < 15; i++) {
      expect((await login(user.email, user.password)).status).toBe(200);
    }
    for (let i = 0; i < 5; i++) {
      expect((await login(user.email, "wrong-pass")).status).toBe(401);
      const join = await as(user).post("/api/group/join").send({ inviteCode: "ZZZZZZZZ" });
      expect(join.status).toBeGreaterThanOrEqual(400);
    }

    const blocked = await login(user.email, user.password);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toBe(
      "Too many wrong tries. Wait 15 minutes and try again.",
    );
    const join = await as(user).post("/api/group/join").send({ inviteCode: "ZZZZZZZZ" });
    expect(join.status).toBe(429);
  });

  test("register gets 429 after 10 new accounts", async () => {
    const register = (i) =>
      request(app)
        .post("/api/auth/register")
        .send({
          username: "limits",
          email: `signup-${process.pid}-${Date.now()}-${i}@test.com`,
          password: "test1234",
        });

    for (let i = 0; i < 10; i++) {
      expect((await register(i)).status).toBe(201);
    }

    const blocked = await register(10);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toBe(
      "Too many new accounts. Wait 15 minutes and try again.",
    );
  });

  // Last in the file: it uses up the general limit, so later requests get 429.
  test("any route gets 429 after 300 requests in a minute", async () => {
    let status = 200;
    let sent = 0;
    let res;
    while (status !== 429 && sent <= 300) {
      res = await request(app).get("/api/health");
      status = res.status;
      sent += 1;
    }

    expect(status).toBe(429);
    expect(res.body.error).toBe("Too many requests. Wait a minute and try again.");
  });
});
