const express = require('express')
const router = express.Router()
const {
  listCompletions,
  listCompletionsPage,
  deleteCompletion,
} = require('../controllers/completion')
const { verifyToken, requireGroup } = require('../middleware/auth')
const checkId = require('../middleware/checkId')

router.use(verifyToken, requireGroup)
router.param('id', checkId)

router.get('/', listCompletions)
router.get('/page', listCompletionsPage)
router.delete('/:id', deleteCompletion)

module.exports = router
