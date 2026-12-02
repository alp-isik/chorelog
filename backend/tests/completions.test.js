const { newUser, newMemberOf, as } = require("./helpers");
const { TaskCompletion } = require("../models");

let admin;

beforeAll(async () => {
  admin = await newUser("admin");
});

async function createTask(user, fields) {
  const res = await as(user).post("/api/tasks").send(fields);
  return res.body.task;
}

function complete(user, task, body) {
  return as(user).post(`/api/tasks/${task.id}/complete`).send(body);
}

describe("points", () => {
  test("basePoints × priority × quantity", async () => {
    const task = await createTask(admin, {
      name: "Vacuum",
      basePoints: 10,
      priority: "high", // × 3
    });

    const res = await complete(admin, task, { quantity: 2 });

    expect(res.status).toBe(201);
    expect(res.body.completion.pointsEarned).toBe(60);
  });

  test("a task with options uses the chosen option's points", async () => {
    const task = await createTask(admin, {
      name: "Laundry",
      priority: "medium", // × 2
      hasOptions: true,
      options: [
        { label: "Wash", points: 5 },
        { label: "Fold", points: 8 },
      ],
    });

    const res = await complete(admin, task, {
      selectedOptionId: task.options[1].id,
    });

    expect(res.body.completion.option.label).toBe("Fold");
    expect(res.body.completion.pointsEarned).toBe(16);
  });

  test("changing a task's points also changes its past completions", async () => {
    const owner = await newUser("owner");
    const task = await createTask(owner, { name: "Cook", basePoints: 5 });
    await complete(owner, task);

    await as(owner).patch(`/api/tasks/${task.id}`).send({ basePoints: 8 });
    const res = await as(owner).get("/api/completions");

    expect(res.body.completions[0].pointsEarned).toBe(8);
  });
});

describe("logging a completion", () => {
  test("works with no body: quantity 1, dated now, logged by you", async () => {
    const task = await createTask(admin, { name: "Bins", basePoints: 2 });

    const res = await as(admin).post(`/api/tasks/${task.id}/complete`);

    expect(res.status).toBe(201);
    expect(res.body.completion.quantity).toBe(1);
    expect(res.body.completion.user.id).toBe(admin.id);
    expect(res.body.completion.user).not.toHaveProperty("passwordHash");
  });

  test("the same task can be logged again straight away", async () => {
    const task = await createTask(admin, { name: "Meal", basePoints: 3 });

    const first = await complete(admin, task);
    const second = await complete(admin, task);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
  });

  test("quantity must be a whole number of at least 1", async () => {
    const task = await createTask(admin, { name: "Bags", basePoints: 1 });

    for (const quantity of [0, -2, 1.5, "three"]) {
      const res = await complete(admin, task, { quantity });
      expect(res.status).toBe(400);
    }
  });

  test("can be given a past date", async () => {
    const task = await createTask(admin, { name: "Gym", basePoints: 5 });

    const res = await complete(admin, task, { completedAt: "2026-09-29" });

    expect(res.status).toBe(201);
    expect(res.body.completion.completedAt).toBe("2026-09-29T00:00:00.000Z");
  });

  test("can't be given a future date or something that isn't a date", async () => {
    const task = await createTask(admin, { name: "Gym", basePoints: 5 });

    const future = await complete(admin, task, { completedAt: "2099-01-01" });
    const nonsense = await complete(admin, task, { completedAt: "banana" });

    expect(future.status).toBe(400);
    expect(nonsense.status).toBe(400);
  });

  test("the date must be ISO text for a real day from the year 2000 on", async () => {
    const task = await createTask(admin, { name: "Dates", basePoints: 1 });

    // 5 would be saved as 1970, "0001-01-01" as 2001.
    const badDates = [5, "0001-01-01", "1999-12-31", "2026-02-31", [2020, 1], "1 May 2026"];
    for (const completedAt of badDates) {
      const res = await complete(admin, task, { completedAt });
      expect(res.status).toBe(400);
    }

    const withTime = await complete(admin, task, {
      completedAt: "2026-09-29T18:30:00Z",
    });
    expect(withTime.status).toBe(201);
    expect(withTime.body.completion.completedAt).toBe("2026-09-29T18:30:00.000Z");
  });

  test("quantity must fit in the database", async () => {
    const task = await createTask(admin, { name: "Huge", basePoints: 1 });

    for (const quantity of [1e12, 2 ** 31]) {
      const res = await complete(admin, task, { quantity });
      expect(res.status).toBe(400);
    }
  });

  test("a comment over 64 KB is refused", async () => {
    const task = await createTask(admin, { name: "Chatty", basePoints: 1 });

    const res = await complete(admin, task, { comment: "y".repeat(70000) });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain("Comment is too long (max 64 KB).");
  });

  test("quantity and option id can be sent as text, like a form sends them", async () => {
    const task = await createTask(admin, {
      name: "Form",
      hasOptions: true,
      options: [{ label: "Only", points: 4 }],
    });

    const res = await complete(admin, task, {
      selectedOptionId: String(task.options[0].id),
      quantity: "2",
    });
    const badId = await complete(admin, task, {
      selectedOptionId: `${task.options[0].id}abc`,
    });
    const badQuantity = await complete(admin, task, {
      selectedOptionId: task.options[0].id,
      quantity: "2.5",
    });

    expect(res.status).toBe(201);
    expect(res.body.completion.pointsEarned).toBe(8);
    expect(badId.status).toBe(400);
    expect(badQuantity.status).toBe(400);
  });

  test("a task with options needs one of its own options", async () => {
    const task = await createTask(admin, {
      name: "Workout",
      hasOptions: true,
      options: [{ label: "Push", points: 5 }],
    });
    const otherTask = await createTask(admin, {
      name: "Other",
      hasOptions: true,
      options: [{ label: "Elsewhere", points: 1 }],
    });

    const none = await complete(admin, task, {});
    const foreign = await complete(admin, task, {
      selectedOptionId: otherTask.options[0].id,
    });

    expect(none.status).toBe(400);
    expect(foreign.status).toBe(400);
  });

  test("a task that requires a comment rejects a log without one", async () => {
    const task = await createTask(admin, {
      name: "Other",
      basePoints: 1,
      requiresComment: true,
    });

    const without = await complete(admin, task, {});
    const withComment = await complete(admin, task, { comment: "Fixed the tap" });

    expect(without.status).toBe(400);
    expect(withComment.status).toBe(201);
    expect(withComment.body.completion.comment).toBe("Fixed the tap");
  });

  test("an archived task can't be logged", async () => {
    const task = await createTask(admin, { name: "Retired", basePoints: 1 });
    await as(admin).patch(`/api/tasks/${task.id}/archive`);

    const res = await complete(admin, task);

    expect(res.status).toBe(404);
  });

  test("another group's task can't be logged", async () => {
    const outsider = await newUser("outsider");
    const task = await createTask(admin, { name: "Ours", basePoints: 1 });

    const res = await complete(outsider, task);

    expect(res.status).toBe(404);
  });

  test("a member can log any task in their group", async () => {
    const member = await newMemberOf(admin);
    const task = await createTask(admin, { name: "Shared", basePoints: 1 });

    const res = await complete(member, task);

    expect(res.status).toBe(201);
    expect(res.body.completion.user.id).toBe(member.id);
  });
});

describe("listing completions", () => {
  test("shows the whole group's completions, newest chore date first", async () => {
    const owner = await newUser("owner");
    const member = await newMemberOf(owner);
    const outsider = await newUser("outsider");
    const task = await createTask(owner, { name: "Dishes", basePoints: 1 });
    const theirTask = await createTask(outsider, { name: "Theirs", basePoints: 1 });
    await complete(owner, task, { completedAt: "2026-09-01" });
    await complete(member, task, { completedAt: "2026-09-03" });
    await complete(owner, task, { completedAt: "2026-09-02" });
    await complete(outsider, theirTask);

    const res = await as(owner).get("/api/completions");

    expect(res.status).toBe(200);
    expect(res.body.completions.map((c) => c.completedAt.slice(0, 10))).toEqual([
      "2026-09-03",
      "2026-09-02",
      "2026-09-01",
    ]);
  });

  test("history for one task shows only that task", async () => {
    const owner = await newUser("owner");
    const dishes = await createTask(owner, { name: "Dishes", basePoints: 1 });
    const bins = await createTask(owner, { name: "Bins", basePoints: 1 });
    await complete(owner, dishes);
    await complete(owner, dishes);
    await complete(owner, bins);

    const res = await as(owner).get(`/api/tasks/${dishes.id}/completions`);

    expect(res.body.completions).toHaveLength(2);
  });

  test("history for another group's task is empty", async () => {
    const outsider = await newUser("outsider");
    const task = await createTask(admin, { name: "Private", basePoints: 1 });
    await complete(admin, task);

    const res = await as(outsider).get(`/api/tasks/${task.id}/completions`);

    expect(res.body.completions).toHaveLength(0);
  });
});

describe("deleting a completion", () => {
  test("you can undo your own log on the day you made it", async () => {
    const task = await createTask(admin, { name: "Oops", basePoints: 1 });
    const completion = (await complete(admin, task)).body.completion;

    const res = await as(admin).delete(`/api/completions/${completion.id}`);

    expect(res.status).toBe(200);
  });

  test("a backdated log can still be undone on the day it was typed in", async () => {
    const task = await createTask(admin, { name: "Late", basePoints: 1 });
    const completion = (
      await complete(admin, task, { completedAt: "2026-09-01" })
    ).body.completion;

    const res = await as(admin).delete(`/api/completions/${completion.id}`);

    expect(res.status).toBe(200);
  });

  test("a log typed in on an earlier day can't be deleted", async () => {
    const task = await createTask(admin, { name: "Old", basePoints: 1 });
    const completion = (await complete(admin, task)).body.completion;
    // Pretend it was typed in two days ago. Sequelize won't change createdAt
    // through the model, so this goes straight to the table.
    await TaskCompletion.sequelize.query(
      "UPDATE task_completions SET createdAt = NOW() - INTERVAL 2 DAY WHERE id = ?",
      { replacements: [completion.id] },
    );

    const res = await as(admin).delete(`/api/completions/${completion.id}`);

    expect(res.status).toBe(400);
  });

  test("a member can't delete someone else's log, but an admin can", async () => {
    const member = await newMemberOf(admin);
    const task = await createTask(admin, { name: "Shared", basePoints: 1 });
    const adminsLog = (await complete(admin, task)).body.completion;
    const membersLog = (await complete(member, task)).body.completion;

    const memberTries = await as(member).delete(`/api/completions/${adminsLog.id}`);
    const adminDoes = await as(admin).delete(`/api/completions/${membersLog.id}`);

    expect(memberTries.status).toBe(403);
    expect(adminDoes.status).toBe(200);
  });

  test("another group's log is not found", async () => {
    const outsider = await newUser("outsider");
    const task = await createTask(admin, { name: "Ours", basePoints: 1 });
    const completion = (await complete(admin, task)).body.completion;

    const res = await as(outsider).delete(`/api/completions/${completion.id}`);

    expect(res.status).toBe(404);
  });
});
