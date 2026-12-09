const { newUser, newMemberOf, as } = require("./helpers");

let admin;

beforeAll(async () => {
  admin = await newUser("admin");
});

async function createCategory(user, name) {
  const res = await as(user).post("/api/categories").send({ name });
  return res.body.category;
}

test("admin can create a category", async () => {
  const res = await as(admin).post("/api/categories").send({ name: "Kitchen" });

  expect(res.status).toBe(201);
  expect(res.body.category.name).toBe("Kitchen");
  expect(res.body.category.groupId).toBe(admin.groupId);
});

test("the same name can't exist twice in one group, whatever the letter case", async () => {
  await createCategory(admin, "Bathroom");

  const res = await as(admin).post("/api/categories").send({ name: "bathroom" });

  expect(res.status).toBe(409);
  expect(res.body.error).toBe("A category with that name already exists.");
});

test("two groups can each have a category with the same name", async () => {
  const otherAdmin = await newUser("other");
  await createCategory(admin, "Garden");

  const res = await as(otherAdmin).post("/api/categories").send({ name: "Garden" });

  expect(res.status).toBe(201);
});

test("a blank name is rejected", async () => {
  const res = await as(admin).post("/api/categories").send({ name: "" });

  expect(res.status).toBe(400);
});

test("a name of only spaces or a number is rejected", async () => {
  const blank = await as(admin).post("/api/categories").send({ name: "   " });
  const number = await as(admin).post("/api/categories").send({ name: 7 });

  expect(blank.status).toBe(400);
  expect(blank.body.error).toContain("Category name must be text, and not blank.");
  expect(number.status).toBe(400);
});

test("spaces around a name go, so ' Hall ' and 'Hall' are the same name", async () => {
  const created = await as(admin).post("/api/categories").send({ name: " Hall " });
  const again = await as(admin).post("/api/categories").send({ name: "Hall" });

  expect(created.body.category.name).toBe("Hall");
  expect(again.status).toBe(409);
});

test("a missing name is rejected", async () => {
  const res = await as(admin).post("/api/categories").send({});

  expect(res.status).toBe(400);
});

test("the list only shows your own group's categories, sorted by name", async () => {
  const owner = await newUser("owner");
  const outsider = await newUser("outsider");
  await createCategory(owner, "Meals");
  await createCategory(owner, "Gym");
  await createCategory(outsider, "Secret");

  const res = await as(owner).get("/api/categories");

  expect(res.status).toBe(200);
  expect(res.body.categories.map((c) => c.name)).toEqual(["Gym", "Meals"]);
});

test("admin can rename a category", async () => {
  const category = await createCategory(admin, "Livingroom");

  const res = await as(admin)
    .patch(`/api/categories/${category.id}`)
    .send({ name: "Living room" });

  expect(res.status).toBe(200);
  expect(res.body.category.name).toBe("Living room");
});

test("another group's category can't be renamed or deleted", async () => {
  const outsider = await newUser("outsider");
  const category = await createCategory(admin, "Office");

  const rename = await as(outsider)
    .patch(`/api/categories/${category.id}`)
    .send({ name: "Hacked" });
  const remove = await as(outsider).delete(`/api/categories/${category.id}`);

  expect(rename.status).toBe(404);
  expect(remove.status).toBe(404);
});

test("deleting a category leaves its tasks uncategorized", async () => {
  const owner = await newUser("owner");
  const category = await createCategory(owner, "Hallway");
  await as(owner)
    .post("/api/tasks")
    .send({ name: "Sweep", basePoints: 2, categoryId: category.id });

  const res = await as(owner).delete(`/api/categories/${category.id}`);
  const tasks = await as(owner).get("/api/tasks");

  expect(res.status).toBe(200);
  expect(tasks.body.tasks).toHaveLength(1);
  expect(tasks.body.tasks[0].category).toBeNull();
});

test("a member can list categories but not create, rename or delete them", async () => {
  const member = await newMemberOf(admin);
  const category = await createCategory(admin, "Laundry room");

  const list = await as(member).get("/api/categories");
  const create = await as(member).post("/api/categories").send({ name: "Nope" });
  const rename = await as(member)
    .patch(`/api/categories/${category.id}`)
    .send({ name: "Nope" });
  const remove = await as(member).delete(`/api/categories/${category.id}`);

  expect(list.status).toBe(200);
  expect(create.status).toBe(403);
  expect(rename.status).toBe(403);
  expect(remove.status).toBe(403);
});
