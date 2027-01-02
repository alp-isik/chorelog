// Loads a chore list into the household of the person with this email, in the
// database that .env points to: the starter list (data/choreLists.js), or a
// list of your own in a JSON file of the same shape.
//   npm run load-chores -- <email> <starter|file.json> [--archive-others]
// --archive-others archives the household's active chores that are not on
// the list. They keep their logs and can be brought back.
const fs = require('node:fs')
const { Op } = require('sequelize')
const { sequelize, User, Chore } = require('../models')
const { addChoreList } = require('../services/choreList')
const { lockHousehold } = require('../services/householdLocks')
const { STARTER_CHORES } = require('../data/choreLists')

function readList(source) {
  if (source === 'starter') {
    return STARTER_CHORES
  }
  const list = JSON.parse(fs.readFileSync(source, 'utf8'))
  if (!Array.isArray(list) || !list.every((section) => Array.isArray(section?.chores))) {
    throw new Error(`${source} must be a list like [{ "category": "Kitchen", "chores": [] }].`)
  }
  return list
}

// Returns how many it archived.
async function archiveOthers(householdId, list, transaction) {
  const choreNames = list.flatMap((section) => section.chores.map((chore) => chore.name))
  const [archived] = await Chore.update(
    { isActive: false },
    { where: { householdId, isActive: true, name: { [Op.notIn]: choreNames } }, transaction },
  )
  return archived
}

async function main() {
  const [email, source, flag] = process.argv.slice(2)
  if (!email || !source || (flag !== undefined && flag !== '--archive-others')) {
    throw new Error('Use: npm run load-chores -- <email> <starter|file.json> [--archive-others]')
  }
  const list = readList(source)

  const user = await User.findOne({ where: { email } })
  if (!user || !user.householdId) {
    throw new Error(`${email} is not in a household.`)
  }

  const { name, archived, added } = await sequelize.transaction(async (transaction) => {
    const household = await lockHousehold(user.householdId, transaction)
    const archived = flag ? await archiveOthers(household.id, list, transaction) : 0
    const added = await addChoreList(
      list,
      { householdId: household.id, userId: user.id },
      transaction,
    )
    return { name: household.name, archived, added }
  })
  console.log(`${name}: added ${added} chores, archived ${archived}.`)
}

main()
  .catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
  .finally(() => sequelize.close())
