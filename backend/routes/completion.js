const express = require('express')
const router = express.Router()
const {
  listRecentCompletions,
  listCompletionsPage,
  changeCompletion,
  deleteCompletion,
  deleteCompletions,
} = require('../controllers/completion')
const { verifyToken, requireGroup } = require('../middleware/auth')
const checkId = require('../middleware/checkId')

router.use(verifyToken, requireGroup)
router.param('id', checkId)

router.get('/', listRecentCompletions)
router.get('/page', listCompletionsPage)
router.post('/remove', deleteCompletions)
router.patch('/:id', changeCompletion)
router.delete('/:id', deleteCompletion)

module.exports = router
