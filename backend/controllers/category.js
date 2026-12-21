const { Category } = require('../models')

function findInGroup(id, groupId) {
  return Category.findOne({ where: { id, groupId } })
}

// POST /api/categories
// Admin only. picture is optional: a name from utils/categoryPictures.js.
async function createCategory(req, res) {
  const category = await Category.create({
    name: req.body.name,
    picture: req.body.picture,
    groupId: req.user.groupId,
  })

  res.status(201).json({ category })
}

// GET /api/categories
// All group members.
async function listCategories(req, res) {
  const categories = await Category.findAll({
    where: { groupId: req.user.groupId },
    order: [['name', 'ASC']],
  })

  res.json({ categories })
}

// PATCH /api/categories/:id
// Admin only. Changes only the fields that are sent, in place, so its tasks keep
// pointing at it. picture: null goes back to the picture by the name.
async function updateCategory(req, res) {
  const category = await findInGroup(req.params.id, req.user.groupId)

  if (!category) {
    return res.status(404).json({ error: 'This category is gone already.' })
  }

  for (const field of ['name', 'picture']) {
    if (req.body[field] !== undefined) {
      category[field] = req.body[field]
    }
  }
  await category.save()

  res.json({ category })
}

// DELETE /api/categories/:id
// Admin only. Tasks in the category become uncategorized.
async function deleteCategory(req, res) {
  const category = await findInGroup(req.params.id, req.user.groupId)

  if (!category) {
    return res.status(404).json({ error: 'This category is gone already.' })
  }

  await category.destroy()

  res.json({ message: `"${category.name}" has been deleted.` })
}

module.exports = {
  createCategory,
  listCategories,
  updateCategory,
  deleteCategory,
}
