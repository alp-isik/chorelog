const categoryService = require('../services/category')

// POST /api/categories
// picture is optional: a name from data/categoryPictures.js.
async function createCategory(req, res) {
  const category = await categoryService.createCategory(req.user, req.body)

  res.status(201).json({ category })
}

// GET /api/categories
async function listCategories(req, res) {
  const categories = await categoryService.listCategories(req.user.householdId)

  res.json({ categories })
}

// PATCH /api/categories/:id
// picture: null goes back to the picture by the name.
async function updateCategory(req, res) {
  const category = await categoryService.updateCategory(req.user, req.params.id, req.body)

  res.json({ category })
}

// DELETE /api/categories/:id
async function deleteCategory(req, res) {
  const name = await categoryService.deleteCategory(req.user, req.params.id)

  res.json({ message: `"${name}" has been deleted.` })
}

module.exports = {
  createCategory,
  listCategories,
  updateCategory,
  deleteCategory,
}
