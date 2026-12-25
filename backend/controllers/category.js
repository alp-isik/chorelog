const { sequelize, Category } = require('../models')
const { lockAsAdmin } = require('../services/groupLocks')
const AppError = require('../utils/AppError')

// Throws a 404 when the category is not there, or is in another group.
async function findInGroup(id, groupId, transaction) {
  const category = await Category.findOne({ where: { id, groupId }, transaction })
  if (!category) {
    throw new AppError(404, 'This category is gone already.')
  }
  return category
}

// POST /api/categories
// Admin only. picture is optional: a name from data/categoryPictures.js.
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

  for (const field of ['name', 'picture']) {
    if (req.body[field] !== undefined) {
      category[field] = req.body[field]
    }
  }
  await category.save()

  res.json({ category })
}

// DELETE /api/categories/:id
// Admin only. Tasks in the category become uncategorized: under the household lock, or it deadlocks
// with the last person who leaves and takes both along.
async function deleteCategory(req, res) {
  const category = await sequelize.transaction(async (transaction) => {
    const { group } = await lockAsAdmin(req.user, transaction)
    const category = await findInGroup(req.params.id, group.id, transaction)
    await category.destroy({ transaction })
    return category
  })

  res.json({ message: `"${category.name}" has been deleted.` })
}

module.exports = {
  createCategory,
  listCategories,
  updateCategory,
  deleteCategory,
}
