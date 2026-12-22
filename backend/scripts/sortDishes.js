// Gives the dinner chores from before there were kinds their kinds, and puts each dish
// under one, in the database that .env points to. Start the API once before: it makes the
// new columns. Run this once. A second run finds nothing left to do. Every log keeps its
// dish and its points.
//   npm run sort-dishes              prints where each dish would go, and saves nothing
//   npm run sort-dishes -- --write   saves it
const { sequelize, Group } = require('../models')
const { sortOldDinners } = require('../services/oldDinners')

async function main() {
  const [flag] = process.argv.slice(2)
  if (flag !== undefined && flag !== '--write') {
    throw new Error('Use: npm run sort-dishes [-- --write]')
  }
  const save = flag === '--write'

  let count = 0
  for (const group of await Group.findAll({ order: [['id', 'ASC']] })) {
    for (const { chore, moves } of await sortOldDinners(group.id, { save })) {
      count += 1
      console.log(`${group.name}, ${chore}:`)
      for (const { label, kind } of moves) {
        console.log(`  ${label} -> ${kind}`)
      }
    }
  }
  console.log(`${count} dinner chores had no kinds.`)
  console.log(save ? 'Saved.' : 'Nothing is saved. To save it: npm run sort-dishes -- --write')
}

main()
  .catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
  .finally(() => sequelize.close())
