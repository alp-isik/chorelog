const { newUser, newMemberOf, as } = require("./helpers");

let admin;

beforeAll(async () => {
  admin = await newUser("admin");
});

async function createTask(user, fields) {
  const res = await as(user).post("/api/tasks").send(fields);
  return res.body.task;
}

describe("creating a task", () => {
  test("a simple task with fixed points", async () => {
    const res = await as(admin)
      .post("/api/tasks")
      .send({ name: "Vacuum", basePoints: 10, priority: "medium" });

    expect(res.status).toBe(201);
    expect(res.body.task).toMatchObject({
      name: "Vacuum",
      basePoints: 10,
      priority: "medium",
      hasOptions: false,
      requiresComment: false,
      isActive: true,
      groupId: admin.groupId,
    });
  });

  test("priority is low unless set", async () => {
    const task = await createTask(admin, { name: "Dust", basePoints: 1 });

    expect(task.priority).toBe("low");
  });

  test("a task with options keeps them in the order they were sent", async () => {
    const res = await as(admin)
      .post("/api/tasks")
      .send({
        name: "Muscle workout",
        hasOptions: true,
        options: [
          { label: "Push", points: 5 },
          { label: "Pull", points: 5 },
          { label: "Legs", points: 5 },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.task.options.map((o) => o.label)).toEqual([
      "Push",
      "Pull",
      "Legs",
    ]);
  });

  test("a name is required", async () => {
    const res = await as(admin).post("/api/tasks").send({ basePoints: 5 });

    expect(res.status).toBe(400);
  });

  test("basePoints is required when there are no options", async () => {
    const res = await as(admin).post("/api/tasks").send({ name: "No points" });

    expect(res.status).toBe(400);
  });

  test("points can't be negative", async () => {
    const res = await as(admin)
      .post("/api/tasks")
      .send({ name: "Negative", basePoints: -5 });

    expect(res.status).toBe(400);
  });

  test("hasOptions needs at least one option", async () => {
    const res = await as(admin)
      .post("/api/tasks")
      .send({ name: "Empty", hasOptions: true, options: [] });

    expect(res.status).toBe(400);
  });

  test("an invalid option means the task is not saved at all", async () => {
    const owner = await newUser("owner");

    const res = await as(owner)
      .post("/api/tasks")
      .send({
        name: "Half saved",
        hasOptions: true,
        options: [
          { label: "Fine", points: 1 },
          { label: "Bad", points: -1 },
        ],
      });
    const tasks = await as(owner).get("/api/tasks");

    expect(res.status).toBe(400);
    expect(tasks.body.tasks).toHaveLength(0);
  });

  test("an unknown priority is rejected", async () => {
    const res = await as(admin)
      .post("/api/tasks")
      .send({ name: "Urgent", basePoints: 1, priority: "urgent" });

    expect(res.status).toBe(400);
  });

  test("can use a category from your own group", async () => {
    const category = (
      await as(admin).post("/api/categories").send({ name: "Gym" })
    ).body.category;

    const task = await createTask(admin, {
      name: "Cardio",
      basePoints: 3,
      categoryId: category.id,
    });

    expect(task.categoryId).toBe(category.id);
  });

  test("can't use another group's category", async () => {
    const outsider = await newUser("outsider");
    const theirCategory = (
      await as(outsider).post("/api/categories").send({ name: "Theirs" })
    ).body.category;

    const res = await as(admin)
      .post("/api/tasks")
      .send({ name: "Sneaky", basePoints: 1, categoryId: theirCategory.id });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Category not found.");
  });
});

describe("listing tasks", () => {
  test("shows only your group's active tasks, each with its category", async () => {
    const owner = await newUser("owner");
    const outsider = await newUser("outsider");
    const category = (
      await as(owner).post("/api/categories").send({ name: "Kitchen" })
    ).body.category;
    await createTask(owner, { name: "Dishes", basePoints: 2, categoryId: category.id });
    await createTask(owner, { name: "Bins", basePoints: 1 });
    await createTask(outsider, { name: "Not yours", basePoints: 1 });

    const res = await as(owner).get("/api/tasks");

    expect(res.status).toBe(200);
    // uncategorized first, then by category name
    expect(res.body.tasks.map((t) => t.name)).toEqual(["Bins", "Dishes"]);
    expect(res.body.tasks[0].category).toBeNull();
    expect(res.body.tasks[1].category.name).toBe("Kitchen");
  });
});

describe("updating a task", () => {
  test("changes only the fields that were sent", async () => {
    const task = await createTask(admin, { name: "Mop", basePoints: 4 });

    const res = await as(admin)
      .patch(`/api/tasks/${task.id}`)
      .send({ basePoints: 6, priority: "high" });

    expect(res.status).toBe(200);
    expect(res.body.task).toMatchObject({
      name: "Mop",
      basePoints: 6,
      priority: "high",
    });
  });

  test("points can't be changed to a negative number", async () => {
    const task = await createTask(admin, { name: "Iron", basePoints: 4 });

    const res = await as(admin)
      .patch(`/api/tasks/${task.id}`)
      .send({ basePoints: -1 });

    expect(res.status).toBe(400);
  });

  test("sending categoryId null removes the category", async () => {
    const category = (
      await as(admin).post("/api/categories").send({ name: "Bedroom" })
    ).body.category;
    const task = await createTask(admin, {
      name: "Make bed",
      basePoints: 1,
      categoryId: category.id,
    });

    const res = await as(admin)
      .patch(`/api/tasks/${task.id}`)
      .send({ categoryId: null });

    expect(res.body.task.categoryId).toBeNull();
  });

  test("another group's task is not found", async () => {
    const outsider = await newUser("outsider");
    const task = await createTask(admin, { name: "Mine", basePoints: 1 });

    const res = await as(outsider)
      .patch(`/api/tasks/${task.id}`)
      .send({ name: "Hacked" });

    expect(res.status).toBe(404);
  });

  test("an id that is not a number is not found", async () => {
    const res = await as(admin).patch("/api/tasks/abc").send({ name: "x" });

    expect(res.status).toBe(404);
  });
});

describe("archiving and deleting", () => {
  test("an archived task leaves the list and shows up under archived", async () => {
    const owner = await newUser("owner");
    const task = await createTask(owner, { name: "Old chore", basePoints: 1 });

    const archive = await as(owner).patch(`/api/tasks/${task.id}/archive`);
    const active = await as(owner).get("/api/tasks");
    const archived = await as(owner).get("/api/tasks/archived");

    expect(archive.status).toBe(200);
    expect(active.body.tasks).toHaveLength(0);
    expect(archived.body.tasks.map((t) => t.name)).toEqual(["Old chore"]);
  });

  test("an archived task can be reactivated", async () => {
    const task = await createTask(admin, { name: "Comeback", basePoints: 1 });
    await as(admin).patch(`/api/tasks/${task.id}/archive`);

    const res = await as(admin).patch(`/api/tasks/${task.id}/reactivate`);

    expect(res.status).toBe(200);
    expect(res.body.task.isActive).toBe(true);
  });

  test("a task must be archived before it can be deleted", async () => {
    const task = await createTask(admin, { name: "Still active", basePoints: 1 });

    const res = await as(admin)
      .delete(`/api/tasks/${task.id}`)
      .send({ confirmName: "Still active" });

    expect(res.status).toBe(400);
  });

  test("deleting needs the task's exact name as confirmation", async () => {
    const task = await createTask(admin, { name: "Careful", basePoints: 1 });
    await as(admin).patch(`/api/tasks/${task.id}/archive`);

    const wrongName = await as(admin)
      .delete(`/api/tasks/${task.id}`)
      .send({ confirmName: "careful" });
    const noBody = await as(admin).delete(`/api/tasks/${task.id}`);

    expect(wrongName.status).toBe(400);
    expect(noBody.status).toBe(400);
  });

  test("deleting a task removes its options and completions too", async () => {
    const owner = await newUser("owner");
    const task = await createTask(owner, {
      name: "Gym",
      hasOptions: true,
      options: [{ label: "Push", points: 5 }],
    });
    await as(owner)
      .post(`/api/tasks/${task.id}/complete`)
      .send({ selectedOptionId: task.options[0].id });
    await as(owner).patch(`/api/tasks/${task.id}/archive`);

    const res = await as(owner)
      .delete(`/api/tasks/${task.id}`)
      .send({ confirmName: "Gym" });
    const completions = await as(owner).get("/api/completions");

    expect(res.status).toBe(200);
    expect(completions.body.completions).toHaveLength(0);
  });
});

describe("what a member may do", () => {
  test("list tasks, but not create, change, archive or delete them", async () => {
    const member = await newMemberOf(admin);
    const task = await createTask(admin, { name: "Admin's task", basePoints: 1 });

    const list = await as(member).get("/api/tasks");
    const create = await as(member)
      .post("/api/tasks")
      .send({ name: "Nope", basePoints: 1 });
    const update = await as(member)
      .patch(`/api/tasks/${task.id}`)
      .send({ name: "Nope" });
    const archive = await as(member).patch(`/api/tasks/${task.id}/archive`);
    const archivedList = await as(member).get("/api/tasks/archived");
    const remove = await as(member).delete(`/api/tasks/${task.id}`);

    expect(list.status).toBe(200);
    expect(create.status).toBe(403);
    expect(update.status).toBe(403);
    expect(archive.status).toBe(403);
    expect(archivedList.status).toBe(403);
    expect(remove.status).toBe(403);
  });
});
