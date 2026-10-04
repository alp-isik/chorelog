const { Category } = require("../models");

// Every lookup is limited to the user's own group.
function findInGroup(id, groupId) {
  return Category.findOne({ where: { id, groupId } });
}

// POST /api/categories
// Admin only.
async function createCategory(req, res) {
  const category = await Category.create({
    name: req.body.name,
    groupId: req.user.groupId,
  });

  res.status(201).json({ category });
}

// GET /api/categories
// All group members.
async function listCategories(req, res) {
  const categories = await Category.findAll({
    where: { groupId: req.user.groupId },
    order: [["name", "ASC"]],
  });

  res.json({ categories });
}

// PATCH /api/categories/:id
// Admin only. Rename in place — tasks keep pointing at the same category.
async function renameCategory(req, res) {
  const category = await findInGroup(req.params.id, req.user.groupId);

  if (!category) {
    return res.status(404).json({ error: "Category not found." });
  }

  category.name = req.body.name;
  await category.save();

  res.json({ category });
}

// DELETE /api/categories/:id
// Admin only. Tasks in the category become uncategorized.
async function deleteCategory(req, res) {
  const category = await findInGroup(req.params.id, req.user.groupId);

  if (!category) {
    return res.status(404).json({ error: "Category not found." });
  }

  await category.destroy();

  res.json({ message: `"${category.name}" has been deleted.` });
}

module.exports = {
  createCategory,
  listCategories,
  renameCategory,
  deleteCategory,
};
