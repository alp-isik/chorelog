// "Try the app": a household with invented people, a new one for each visitor. It is
// deleted a day later, with its people and all they did in it, unless the visitor makes an account:
// then it is a real household, and theirs.
//
// A trial is a household with trialEndsAt. It never has an invite code, and its people can't leave
// it (refuseTrial in middleware/auth.js), so no real person is ever in one. The visitor becomes a
// real person in the same transaction that takes trialEndsAt away.

const { randomUUID } = require('node:crypto')
const { Op, Transaction } = require('sequelize')
const {
  sequelize,
  CompletionRoom,
  Floor,
  Group,
  Room,
  Task,
  TaskCompletion,
  TaskOption,
  User,
} = require('../models')
const { STARTER_CHORES } = require('../data/choreLists')
const {
  HOUSEHOLD_NAME,
  PEOPLE,
  CATS,
  FLOORS,
  DISHES,
  exampleLogs,
} = require('../data/exampleHousehold')
const { colorFor } = require('../data/personColors')
const { isInWholeHome } = require('../data/roomKinds')
const AppError = require('../utils/AppError')
const { newInviteCode } = require('../utils/inviteCode')
const { NOT_A_TRIAL } = require('../utils/roles')
const { generateToken } = require('../utils/token')
const { readNewAccount } = require('./account')
const { addChoreList } = require('./choreList')
const { lockGroup, lockSelf } = require('./groupLocks')
const { isWholeHome, roomsOfChore } = require('./rooms')

const TRIAL_MS = 24 * 60 * 60 * 1000
// About 400 rows each.
const MAX_TRIALS = 200
const CLEAN_EVERY_MS = 10 * 60 * 1000

// In the place of a password hash. No password matches it, and it finds the people of a trial again,
// also one who was removed from the household.
const TRIAL_MARK = 'trial '
const trialMark = (groupId) => TRIAL_MARK + groupId

// The user needs the password hash: User.scope('withPassword').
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
  for (const [person, username] of Object.entries(PEOPLE)) {
    const takenColors = Object.values(people).map((user) => user.color)
    people[person] = await User.create(
      {
        username,
        // The .invalid domain can never get mail.
        email: `${randomUUID()}@trial.invalid`,
        passwordHash: trialMark(group.id),
        groupId: group.id,
        role: person === 'nora' ? 'owner' : 'member',
        color: colorFor(null, takenColors),
      },
      { transaction },
    )
  }
  return people
}

// Returns the rooms, each with the name of its floor.
async function addRooms(group, transaction) {
  const added = []
  for (const [position, { name: floorName, rooms }] of FLOORS.entries()) {
    const floor = await Floor.create(
      { name: floorName, position, groupId: group.id },
      { transaction },
    )
    for (const room of rooms) {
      const place = { groupId: group.id, floorId: floor.id, position: added.length }
      const { id, name, kind } = await Room.create({ ...room, ...place }, { transaction })
      added.push({ id, name, kind, floorName })
    }
  }
  return added
}

// The ids of the rooms that an invented log counts for. floor: null for the whole home.
function roomIdsFor(task, floor, rooms) {
  return roomsOfChore(task, rooms)
    .filter((room) => task.roomScope !== 'home' || isInWholeHome(room))
    .filter((room) => floor === null || room.floorName === floor)
    .map((room) => room.id)
}

async function addLogs(group, people, rooms, transaction) {
  const tasks = await Task.findAll({
    where: { groupId: group.id },
    include: [{ model: TaskOption, as: 'options' }],
    transaction,
  })
  const roomIds = []
  const logs = exampleLogs(new Date(), group.timeZone).map((log) => {
    const task = tasks.find(({ name }) => name === log.chore)
    const dish = task.options.find(({ label }) => label === log.dish)
    const idsOfLog = roomIdsFor(task, log.floor, rooms)
    roomIds.push(idsOfLog)
    return {
      taskId: task.id,
      userId: people[log.person].id,
      selectedOptionId: dish?.id ?? null,
      completedAt: log.completedAt,
      isWholeHome: isWholeHome(idsOfLog, rooms),
    }
  })
  const saved = await TaskCompletion.bulkCreate(logs, { transaction })
  const places = saved.flatMap(({ id: completionId }, index) =>
    roomIds[index].map((roomId) => ({ completionId, roomId })),
  )
  await CompletionRoom.bulkCreate(places, { transaction })
}

// Returns { token, user }: the visitor is Nora, the owner.
async function createTrial({ timeZone }) {
  const trialEndsAt = new Date(Date.now() + TRIAL_MS)
  const user = await sequelize.transaction(async (transaction) => {
    // In the transaction: each one holds a connection, and Sequelize opens 5 at most. So only a few
    // can count at the same moment and go over the limit together.
    const running = await Group.count({
      where: { trialEndsAt: { [Op.ne]: null } },
      transaction,
    })
    if (running >= MAX_TRIALS) {
      throw new AppError(503, 'Too many people try ChoreLog now. Try again later.')
    }

    const group = await Group.create(
      { name: HOUSEHOLD_NAME, timeZone, trialEndsAt },
      { transaction },
    )
    const people = await addPeople(group, transaction)
    await addChoreList(CHORES, { groupId: group.id, userId: people.nora.id }, transaction)
    const rooms = await addRooms(group, transaction)
    await addLogs(group, people, rooms, transaction)
    return people.nora
  })

  return { token: generateToken(user, { trialEndsAt }), user }
}

// The ids of the invented people. For a read before the transaction, so that one locks only these
// people and not the whole table. Nobody is ever added to them.
async function findPeopleIds(groupId) {
  const people = await User.findAll({
    where: { passwordHash: trialMark(groupId) },
    attributes: ['id'],
  })
  return people.map(({ id }) => id)
}

// Only who still has the mark: never someone who made an account since findPeopleIds.
function deletePeople(ids, groupId, transaction) {
  return User.destroy({ where: { id: ids, passwordHash: trialMark(groupId) }, transaction })
}

// Every log from the app has a requestId. The invented ones (addLogs) have none.
async function findInventedLogIds(groupId) {
  const logs = await TaskCompletion.findAll({
    where: { requestId: null },
    include: [{ model: Task, as: 'task', where: { groupId }, attributes: [] }],
    attributes: ['id'],
  })
  return logs.map(({ id }) => id)
}

// The visitor makes an account and keeps the household, as its owner. Their own logs, the chores
// and every change stay. The invented people and all invented logs go. Returns { token, user }.
async function keepTrial(currentUser, fields) {
  const account = await readNewAccount(fields)
  const { groupId } = currentUser
  const logIds = await findInventedLogIds(groupId)
  const peopleIds = await findPeopleIds(groupId)

  // READ COMMITTED: the delete of the logs then locks only their own rows. Else a log that the visitor
  // sends right now waits with its rooms for this, and this for the lock on the person.
  const isolationLevel = Transaction.ISOLATION_LEVELS.READ_COMMITTED
  const user = await sequelize.transaction({ isolationLevel }, async (transaction) => {
    const group = await lockGroup(groupId, transaction)
    // A second tap, or another tab, was first.
    if (group?.trialEndsAt === null) {
      throw new AppError(403, NOT_A_TRIAL)
    }

    // By id and before the lock on the person. A log that the visitor sends right now has its own
    // row and waits for the person: the other way round, the two could deadlock.
    await TaskCompletion.destroy({ where: { id: logIds }, transaction })
    // 401 when the trial ended a moment ago.
    const visitor = await lockSelf(currentUser, transaction)
    const others = peopleIds.filter((id) => id !== visitor.id)
    await deletePeople(others, groupId, transaction)

    // The owner again, also when they had made someone else the owner. A login of the trial stops.
    visitor.set({
      ...account,
      role: 'owner',
      joinedAt: new Date(),
      tokenVersion: visitor.tokenVersion + 1,
    })
    await visitor.save({ transaction })
    group.set({ trialEndsAt: null, inviteCode: newInviteCode() })
    await group.save({ transaction })
    return visitor
  })

  return { token: generateToken(user), user }
}

async function deleteTrial(groupId) {
  const peopleIds = await findPeopleIds(groupId)
  await sequelize.transaction(async (transaction) => {
    const group = await lockGroup(groupId, transaction)
    // The visitor made an account since deleteOldTrials looked: it is a real household now.
    if (!group?.trialEndsAt) {
      return
    }
    // The people first, as MySQL locks the person of a new log before its chore: the other way
    // round, the two could deadlock.
    await deletePeople(peopleIds, groupId, transaction)
    await group.destroy({ transaction })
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

module.exports = {
  MAX_TRIALS,
  isTrialPerson,
  createTrial,
  keepTrial,
  deleteOldTrials,
  keepDeletingOldTrials,
}
