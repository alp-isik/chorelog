// Fills a new trial (trial.js) with the invented people, chores, rooms and logs of
// data/exampleHousehold.js.

const { randomUUID } = require('node:crypto')
const { CompletionRoom, Floor, Room, Task, TaskCompletion, TaskOption, User } = require('../models')
const { STARTER_CHORES } = require('../data/choreLists')
const { PEOPLE, CATS, FLOORS, DISHES, exampleLogs } = require('../data/exampleHousehold')
const { colorFor } = require('../data/personColors')
const { isInWholeHome } = require('../data/roomKinds')
const { addChoreList } = require('./choreList')
const { isWholeHome, roomsOfChore } = require('./rooms')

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
async function addPeople(group, passwordHash, transaction) {
  const people = {}
  for (const [person, username] of Object.entries(PEOPLE)) {
    const takenColors = Object.values(people).map((user) => user.color)
    people[person] = await User.create(
      {
        username,
        // The .invalid domain can never get mail.
        email: `${randomUUID()}@trial.invalid`,
        passwordHash,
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

// passwordHash: the mark that each invented person gets in its place (trialMark). Returns Nora, the
// owner: the visitor is her.
async function fillTrial(group, passwordHash, transaction) {
  const people = await addPeople(group, passwordHash, transaction)
  await addChoreList(CHORES, { groupId: group.id, userId: people.nora.id }, transaction)
  const rooms = await addRooms(group, transaction)
  await addLogs(group, people, rooms, transaction)
  return people.nora
}

module.exports = { fillTrial }
