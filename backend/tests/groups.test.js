const { newUser, newMemberOf, as } = require("./helpers");
const { Group, Task, Category, User } = require("../models");

function join(user, groupId) {
  return as(user).patch("/api/auth/me/join-group").send({ groupId });
}

async function me(user) {
  return (await as(user).get("/api/auth/me")).body.user;
}

describe("joining a group", () => {
  test("makes you a member of that group", async () => {
    const admin = await newUser("admin");
    const joiner = await newUser("joiner");

    const res = await join(joiner, admin.groupId);

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ role: "member", groupId: admin.groupId });
    expect(res.body.token).toEqual(expect.any(String));
  });

  test("deletes the one-person group you left behind, with everything in it", async () => {
    const admin = await newUser("admin");
    const joiner = await newUser("joiner");
    const oldGroupId = joiner.groupId;
    await as(joiner).post("/api/categories").send({ name: "Old category" });
    const oldTask = (
      await as(joiner).post("/api/tasks").send({ name: "Old task", basePoints: 1 })
    ).body.task;
    await as(joiner).post(`/api/tasks/${oldTask.id}/complete`);

    await join(joiner, admin.groupId);

    expect(await Group.findByPk(oldGroupId)).toBeNull();
    expect(await Task.count({ where: { groupId: oldGroupId } })).toBe(0);
    expect(await Category.count({ where: { groupId: oldGroupId } })).toBe(0);
    expect(await User.findByPk(joiner.id)).not.toBeNull();
  });

  test("you can't join the group you are already in, and you stay admin", async () => {
    const admin = await newUser("admin");

    const res = await join(admin, admin.groupId);

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("You are already in this group.");
    expect((await me(admin)).role).toBe("admin");
  });

  test("needs a real group id", async () => {
    const user = await newUser();

    const missing = await as(user).patch("/api/auth/me/join-group").send({});
    const notANumber = await join(user, "abc");
    const unknown = await join(user, 999999999);

    expect(missing.status).toBe(400);
    expect(notANumber.status).toBe(400);
    expect(unknown.status).toBe(404);
  });

  test("you must leave a shared group before joining another", async () => {
    const admin = await newUser("admin");
    const member = await newMemberOf(admin);
    const otherAdmin = await newUser("other");

    const res = await join(member, otherAdmin.groupId);

    expect(res.status).toBe(400);
  });
});

describe("leaving a group", () => {
  test("gives you a new one-person group where you are admin", async () => {
    const admin = await newUser("admin");
    const member = await newMemberOf(admin, "member");

    const res = await as(member).patch("/api/auth/me/leave-group");

    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe("admin");
    expect(res.body.user.groupId).not.toBe(admin.groupId);
    expect(res.body.group.name).toBe("member's Group");
  });

  test("is not possible when you are the only member", async () => {
    const user = await newUser();

    const res = await as(user).patch("/api/auth/me/leave-group");

    expect(res.status).toBe(400);
  });

  test("is not possible for the only admin while others remain", async () => {
    const admin = await newUser("admin");
    await newMemberOf(admin);

    const res = await as(admin).patch("/api/auth/me/leave-group");

    expect(res.status).toBe(400);
    expect((await me(admin)).groupId).toBe(admin.groupId);
  });

  test("is possible for an admin once another admin exists", async () => {
    const admin = await newUser("admin");
    const member = await newMemberOf(admin);
    await as(admin).patch(`/api/users/${member.id}/role`).send({ role: "admin" });

    const res = await as(admin).patch("/api/auth/me/leave-group");

    expect(res.status).toBe(200);
  });

  test("two admins who leave at the same time never leave the group without an admin", async () => {
    const admin = await newUser("admin");
    const secondAdmin = await newMemberOf(admin, "second");
    await newMemberOf(admin, "member");
    await as(admin)
      .patch(`/api/users/${secondAdmin.id}/role`)
      .send({ role: "admin" });

    const results = await Promise.all([
      as(admin).patch("/api/auth/me/leave-group"),
      as(secondAdmin).patch("/api/auth/me/leave-group"),
    ]);
    const adminsLeft = await User.count({
      where: { groupId: admin.groupId, role: "admin" },
    });

    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
    expect(adminsLeft).toBe(1);
  });
});

describe("removing someone from the group", () => {
  test("gives them a new one-person group", async () => {
    const admin = await newUser("admin");
    const member = await newMemberOf(admin);

    const res = await as(admin).patch(`/api/users/${member.id}/remove-from-group`);
    const removed = await me(member);

    expect(res.status).toBe(200);
    expect(removed.groupId).not.toBe(admin.groupId);
    expect(removed.role).toBe("admin");
  });

  test("you can't remove yourself, a stranger, or an id that isn't a number", async () => {
    const admin = await newUser("admin");
    const stranger = await newUser("stranger");

    const self = await as(admin).patch(`/api/users/${admin.id}/remove-from-group`);
    const other = await as(admin).patch(`/api/users/${stranger.id}/remove-from-group`);
    const text = await as(admin).patch("/api/users/abc/remove-from-group");

    expect(self.status).toBe(400);
    expect(other.status).toBe(404);
    expect(text.status).toBe(400);
  });

  test("a member can't remove anyone", async () => {
    const admin = await newUser("admin");
    const member = await newMemberOf(admin);

    const res = await as(member).patch(`/api/users/${admin.id}/remove-from-group`);

    expect(res.status).toBe(403);
  });
});

describe("changing roles", () => {
  test("an admin can promote and demote a member", async () => {
    const admin = await newUser("admin");
    const member = await newMemberOf(admin);

    const promote = await as(admin)
      .patch(`/api/users/${member.id}/role`)
      .send({ role: "admin" });
    const demote = await as(admin)
      .patch(`/api/users/${member.id}/role`)
      .send({ role: "member" });

    expect(promote.body.user.role).toBe("admin");
    expect(demote.body.user.role).toBe("member");
  });

  test("a role change takes effect straight away, without logging in again", async () => {
    const admin = await newUser("admin");
    const member = await newMemberOf(admin);

    await as(admin).patch(`/api/users/${member.id}/role`).send({ role: "admin" });
    const res = await as(member).post("/api/categories").send({ name: "Now allowed" });

    expect(res.status).toBe(201);
  });

  test("rejects an unknown role, your own role, a stranger, and a bad id", async () => {
    const admin = await newUser("admin");
    const member = await newMemberOf(admin);
    const stranger = await newUser("stranger");

    const badRole = await as(admin)
      .patch(`/api/users/${member.id}/role`)
      .send({ role: "boss" });
    const ownRole = await as(admin)
      .patch(`/api/users/${admin.id}/role`)
      .send({ role: "member" });
    const other = await as(admin)
      .patch(`/api/users/${stranger.id}/role`)
      .send({ role: "member" });
    const text = await as(admin)
      .patch("/api/users/abc/role")
      .send({ role: "admin" });

    expect(badRole.status).toBe(400);
    expect(ownRole.status).toBe(400);
    expect(other.status).toBe(404);
    expect(text.status).toBe(400);
    expect(text.body.error).toBe("Invalid id.");
  });

  test("a member can't change roles", async () => {
    const admin = await newUser("admin");
    const member = await newMemberOf(admin);

    const res = await as(member)
      .patch(`/api/users/${admin.id}/role`)
      .send({ role: "member" });

    expect(res.status).toBe(403);
  });
});
