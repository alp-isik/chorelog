// "Try the app": a household with invented people, a new one for each visitor. It is
// deleted a day later, with its people and all they did in it, unless the visitor makes an account:
// then it is a real household, and theirs.
//
// A trial is a household with trialEndsAt. It never has an invite code, and its people can't leave
// it (refuseTrial in middleware/auth.js), so no real person is ever in one. The visitor becomes a
// real person in the same transaction that takes trialEndsAt away.

const { Op, Transaction } = require('sequelize')
const { sequelize, Chore, Household, Log, User } = require('../models')
const { HOUSEHOLD_NAME } = require('../data/exampleHousehold')
const AppError = require('../utils/AppError')
const { newInviteCode } = require('../utils/inviteCode')
const { NOT_A_TRIAL } = require('../utils/roles')
const { generateToken } = require('../utils/token')
const { readNewAccount } = require('./account')
const { fillTrial } = require('./fillTrial')
const { lockHousehold, lockSelf } = require('./householdLocks')

const TRIAL_MS = 24 * 60 * 60 * 1000
// About 400 rows each.
const MAX_TRIALS = 200
const CLEAN_EVERY_MS = 10 * 60 * 1000

// In the place of a password hash. No password matches it, and it finds the people of a trial again,
// also one who was removed from the household.
const TRIAL_MARK = 'trial '
const trialMark = (householdId) => TRIAL_MARK + householdId

// The user needs the password hash: User.scope('withPassword').
const isTrialPerson = (user) => user.passwordHash.startsWith(TRIAL_MARK)

// Returns { token, user }: the visitor is one of the invented people, the owner.
async function createTrial({ timeZone }) {
  const trialEndsAt = new Date(Date.now() + TRIAL_MS)
  const user = await sequelize.transaction(async (transaction) => {
    // In the transaction: each one holds a connection, and Sequelize opens 5 at most. So only a few
    // can count at the same moment and go over the limit together.
    const running = await Household.count({
      where: { trialEndsAt: { [Op.ne]: null } },
      transaction,
    })
    if (running >= MAX_TRIALS) {
      throw new AppError(503, 'Too many people try ChoreLog now. Try again later.')
    }

    const household = await Household.create(
      { name: HOUSEHOLD_NAME, timeZone, trialEndsAt },
      { transaction },
    )
    return fillTrial(household, trialMark(household.id), transaction)
  })

  return { token: generateToken(user, { trialEndsAt }), user }
}

// The ids of the invented people. For a read before the transaction, so that one locks only these
// people and not the whole table. Nobody is ever added to them.
async function findPeopleIds(householdId) {
  const people = await User.findAll({
    where: { passwordHash: trialMark(householdId) },
    attributes: ['id'],
  })
  return people.map(({ id }) => id)
}

// Only who still has the mark: never someone who made an account since findPeopleIds.
function deletePeople(ids, householdId, transaction) {
  return User.destroy({ where: { id: ids, passwordHash: trialMark(householdId) }, transaction })
}

// Every log from the app has a requestId. The invented ones (fillTrial.js) have none.
async function findInventedLogIds(householdId) {
  const logs = await Log.findAll({
    where: { requestId: null },
    include: [{ model: Chore, as: 'chore', where: { householdId }, attributes: [] }],
    attributes: ['id'],
  })
  return logs.map(({ id }) => id)
}

// The visitor makes an account and keeps the household, as its owner. Their own logs, the chores
// and every change stay. The invented people and all invented logs go. Returns { token, user }.
async function keepTrial(currentUser, fields) {
  const account = await readNewAccount(fields)
  const { householdId } = currentUser
  const logIds = await findInventedLogIds(householdId)
  const peopleIds = await findPeopleIds(householdId)

  // READ COMMITTED: the delete of the logs then locks only their own rows. Else a log that the visitor
  // sends right now waits with its rooms for this, and this for the lock on the person.
  const isolationLevel = Transaction.ISOLATION_LEVELS.READ_COMMITTED
  const user = await sequelize.transaction({ isolationLevel }, async (transaction) => {
    const household = await lockHousehold(householdId, transaction)
    // A second tap, or another tab, was first.
    if (household?.trialEndsAt === null) {
      throw new AppError(403, NOT_A_TRIAL)
    }

    // By id and before the lock on the person. A log that the visitor sends right now has its own
    // row and waits for the person: the other way round, the two could deadlock.
    await Log.destroy({ where: { id: logIds }, transaction })
    // 401 when the trial ended a moment ago.
    const visitor = await lockSelf(currentUser, transaction)
    const others = peopleIds.filter((id) => id !== visitor.id)
    await deletePeople(others, householdId, transaction)

    // The owner again, also when they had made someone else the owner. A login of the trial stops.
    visitor.set({
      ...account,
      role: 'owner',
      joinedAt: new Date(),
      tokenVersion: visitor.tokenVersion + 1,
    })
    await visitor.save({ transaction })
    household.set({ trialEndsAt: null, inviteCode: newInviteCode() })
    await household.save({ transaction })
    return visitor
  })

  return { token: generateToken(user), user }
}

async function deleteTrial(householdId) {
  const peopleIds = await findPeopleIds(householdId)
  await sequelize.transaction(async (transaction) => {
    const household = await lockHousehold(householdId, transaction)
    // The visitor made an account since deleteOldTrials looked: it is a real household now.
    if (!household?.trialEndsAt) {
      return
    }
    // The people first, as MySQL locks the person of a new log before its chore: the other way
    // round, the two could deadlock.
    await deletePeople(peopleIds, householdId, transaction)
    await household.destroy({ transaction })
  })
}

async function deleteOldTrials() {
  const old = await Household.findAll({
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

module.exports = {
  MAX_TRIALS,
  isTrialPerson,
  createTrial,
  keepTrial,
  deleteOldTrials,
  keepDeletingOldTrials,
}
