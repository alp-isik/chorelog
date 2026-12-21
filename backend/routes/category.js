const express = require('express')
const router = express.Router()
const {
  createCategory,
  listCategories,
  updateCategory,
  deleteCategory,
} = require('../controllers/category')
const { verifyToken, requireGroup, requireAdmin } = require('../middleware/auth')
const checkId = require('../middleware/checkId')

router.use(verifyToken, requireGroup)
router.param('id', checkId)

router.get('/', listCategories)
router.post('/', requireAdmin, createCategory)
router.patch('/:id', requireAdmin, updateCategory)
router.delete('/:id', requireAdmin, deleteCategory)

module.exports = router
