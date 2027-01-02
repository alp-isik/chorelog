const express = require('express')
const router = express.Router()
const {
  createCategory,
  listCategories,
  updateCategory,
  deleteCategory,
} = require('../controllers/category')
const { verifyToken, requireHousehold, requireAdmin } = require('../middleware/auth')
const checkId = require('../middleware/checkId')

router.use(verifyToken, requireHousehold)
router.param('id', checkId)

router.get('/', listCategories)
router.post('/', requireAdmin, createCategory)
router.patch('/:id', requireAdmin, updateCategory)
router.delete('/:id', requireAdmin, deleteCategory)

module.exports = router
