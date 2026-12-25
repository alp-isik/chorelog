// "Try it without an account": a household with invented people, a new one for each visitor. It is
// deleted a day later, with its people and all they did in it.
//
// A trial is a household with trialEndsAt. It never has an invite code, and its people can't leave
// it (refuseTrial in middleware/auth.js), so no real person is ever in one.

const { randomUUID } = require('node:crypto')
const { Op } = require('sequelize')
const { sequelize, Group, Task, TaskCompletion, TaskOption, User } = require('../models')
const { STARTER_CHORES } = require('../data/choreLists')
const { HOUSEHOLD_NAME, PEOPLE, CATS, DISHES, exampleLogs } = require('../data/exampleHousehold')
const { PERSON_COLORS } = require('../data/personColors')
const AppError = require('../utils/AppError')
const { generateToken } = require('../utils/token')
const { addChoreList } = require('./choreList')
const { lockGroup } = require('./groupLocks')

const TRIAL_MS = 24 * 60 * 60 * 1000
// About 300 rows each.
const MAX_TRIALS = 200
const CLEAN_EVERY_MS = 10 * 60 * 1000

// In the place of a password hash. No password ever matches it, and it finds the people of a trial
// again, also one who was removed from the household.
const TRIAL_MARK = 'trial '
const trialMark = (groupId) => TRIAL_MARK + groupId

// user: with the password hash.
const isTrialPerson = (user) => user.passwordHash.startsWith(TRIAL_MARK)

// "Make dinner" starts with the dishes on its list.
function withDishes(chore) {
  if (chore.name !== 'Make dinner') {
    return chore
  }
  return { ...chore, options: DISHES.map((label) => ({ label, points: chore.basePoints })) }
}

const CHORES = [
  ...STARTER_CHORES.map((section) => ({ ...section, chores: section.chores.map(withDishes) })),
  CATS,
]

// { nora: User, elias: User, ida: User }
async function addPeople(group, transaction) {
  const people = {}
  for (const [i, [person, username]] of Object.entries(PEOPLE).entries()) {
    people[person] = await User.create(
      {
        username,
        // The .invalid domain can never get mail.
        email: `${randomUUID()}@trial.invalid`,
        passwordHash: trialMark(group.id),
        groupId: group.id,
        role: person === 'nora' ? 'owner' : 'member',
        color: PERSON_COLORS[i],
      },
      { transaction },
    )
  }
  return people
}

async function addLogs(group, people, transaction) {
  const tasks = await Task.findAll({
    where: { groupId: group.id },
    include: [{ model: TaskOption, as: 'options' }],
    transaction,
  })
  const logs = exampleLogs(new Date(), group.timeZone).map((log) => {
    const task = tasks.find(({ name }) => name === log.chore)
    const dish = task.options.find(({ label }) => label === log.dish)
    return {
      taskId: task.id,
      userId: people[log.person].id,
      selectedOptionId: dish?.id ?? null,
      completedAt: log.completedAt,
    }
  })
  await TaskCompletion.bulkCreate(logs, { transaction })
}

// Returns { token, user }: the visitor is Nora, the owner.
async function createTrial({ timeZone }) {
  const user = await sequelize.transaction(async (transaction) => {
    // Counted in the transaction: each one holds a connection, so only a few can count at the same
    // moment and go over the limit together.
    const running = await Group.count({
      where: { trialEndsAt: { [Op.ne]: null } },
      transaction,
    })
    if (running >= MAX_TRIALS) {
      throw new AppError(503, 'Too many people try ChoreLog now. Try again later.')
    }

    const trialEndsAt = new Date(Date.now() + TRIAL_MS)
    const group = await Group.create(
      { name: HOUSEHOLD_NAME, timeZone, trialEndsAt },
      { transaction },
    )
    const people = await addPeople(group, transaction)
    await addChoreList(CHORES, { groupId: group.id, userId: people.nora.id }, transaction)
    await addLogs(group, people, transaction)
    return people.nora
  })

  return { token: generateToken(user), user }
}

async function deleteTrial(groupId) {
  // Before the transaction, so it locks only these people and not the whole table.
  const people = await User.findAll({
    where: { passwordHash: trialMark(groupId) },
    attributes: ['id'],
  })
  await sequelize.transaction(async (transaction) => {
    const group = await lockGroup(groupId, transaction)
    // The people first, as a log locks its person before its chore: the other way round, the two
    // deadlock.
    await User.destroy({ where: { id: people.map(({ id }) => id) }, transaction })
    await group?.destroy({ transaction })
  })
}

async function deleteOldTrials() {
  const old = await Group.findAll({
    where: { trialEndsAt: { [Op.lt]: new Date() } },
    attributes: ['id'],
  })
  for (const { id } of old) {
    await deleteTrial(id)
  }
}

// At the start of the server and then again and again. The end of each trial is in the database, so
// a restart forgets none.
function keepDeletingOldTrials() {
  const clean = () =>
    deleteOldTrials().catch((error) => {
      console.error('Could not delete the old trials. The next try is soon:', error.message)
    })
  clean()
  setInterval(clean, CLEAN_EVERY_MS)
}

module.exports = { MAX_TRIALS, isTrialPerson, createTrial, deleteOldTrials, keepDeletingOldTrials }
