const request = require("supertest");
const app = require("../app");

let counter = 0;

// Registers a brand-new user, who starts as admin of their own one-person
// group. Every test file makes its own users, so files don't affect each other.
async function newUser(username = "tester") {
  counter += 1;
  const email = `${username}-${process.pid}-${Date.now()}-${counter}@test.com`;
  const password = "test1234";

  const res = await request(app)
    .post("/api/auth/register")
    .send({ username, email, password });

  return {
    id: res.body.user.id,
    groupId: res.body.group.id,
    token: res.body.token,
    email,
    password,
  };
}

// A request sent as that user: as(user).post("/api/tasks").send({ ... })
function as(user) {
  const withToken = (method) => (path) =>
    request(app)[method](path).set("Authorization", `Bearer ${user.token}`);

  return {
    get: withToken("get"),
    post: withToken("post"),
    patch: withToken("patch"),
    delete: withToken("delete"),
  };
}

// A second user who has joined the first user's group as a member.
async function newMemberOf(admin, username = "member") {
  const member = await newUser(username);
  await as(member)
    .patch("/api/auth/me/join-group")
    .send({ groupId: admin.groupId });
  member.groupId = admin.groupId;
  return member;
}

module.exports = { app, request, newUser, newMemberOf, as };
