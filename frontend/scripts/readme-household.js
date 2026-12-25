// The household in the README pictures: 3 invented people, and who did what in the last 5 weeks.
// fillHousehold sends it all to the API, the way the app does.

import { cookieOf } from '../e2e/app-steps.js'

// The moment of the pictures, for the API and for the browser. A fixed one, so the pictures look the
// same until the app changes. Every day below counts back from it.
export const NOW = '2026-12-17T19:30:00+01:00'
const TIME_ZONE = 'Europe/Oslo'
const DAYS = 35

// nora is the one who holds the phone.
const NAMES = { nora: 'Nora', elias: 'Elias', ida: 'Ida' }

// In the category Cats, besides the starter chores.
const CAT_CHORES = [
  { name: 'Feed the cats', basePoints: 1, priority: 'high' },
  { name: 'Clean the litter box', basePoints: 2, priority: 'medium' },
]

// Who did a chore: every so many days, at this time, with the people taking turns. null: nobody did
// it that day. On Make dinner, the dishes take turns too.
const HABITS = [
  { chore: 'Feed the cats', every: 1, at: '07:40', turns: ['nora', 'ida', 'nora'] },
  { chore: 'Feed the cats', every: 1, at: '18:05', turns: ['nora', 'elias', 'elias', 'ida'] },
  {
    chore: 'Empty the dishwasher',
    every: 1,
    at: '08:10',
    turns: ['nora', 'elias', 'nora', null, 'ida', 'elias', 'nora', null],
  },
  {
    chore: 'Make dinner',
    every: 1,
    at: '17:30',
    turns: ['elias', 'nora', 'elias', 'ida', null, 'nora', 'elias'],
    dishes: [
      'Tacos',
      'Carbonara',
      'Tomato soup',
      'Lasagne',
      'Salmon',
      'Homemade pizza',
      'Chicken wraps',
      'Chicken curry',
    ],
  },
  {
    chore: 'Tidy the kitchen',
    every: 1,
    at: '18:50',
    turns: ['ida', 'nora', null, 'elias', 'nora'],
  },
  { chore: 'Clean the litter box', every: 2, at: '19:05', turns: ['ida', 'nora', 'ida', 'elias'] },
  { chore: 'Start a wash', every: 3, at: '16:15', turns: ['nora', 'elias', 'nora', 'ida'] },
  { chore: 'Grocery shopping', every: 3, at: '16:40', turns: ['elias', 'nora', 'elias', null] },
  { chore: 'Fold the laundry', every: 4, at: '20:10', turns: ['ida', 'nora', 'elias'] },
  { chore: 'Take out the trash', every: 5, at: '21:00', turns: ['elias', 'ida'] },
  { chore: 'Vacuum', every: 7, at: '11:20', turns: ['elias', 'ida', 'nora'] },
  { chore: 'Clean the toilet', every: 7, at: '12:00', turns: ['nora', 'elias', 'ida'] },
  { chore: 'Put the bins out for pickup', every: 7, at: '21:30', turns: ['elias', 'nora'] },
  { chore: 'Change the bed sheets', every: 14, at: '10:30', turns: ['nora', 'elias'] },
]

async function ask(apiURL, cookie, method, path, body) {
  const answer = await fetch(`${apiURL}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify(body),
  })
  if (!answer.ok) {
    throw new Error(`${method} ${path}: ${answer.status} ${await answer.text()}`)
  }
  return answer
}

async function send(...request) {
  const answer = await ask(...request)
  return answer.json()
}

async function register(apiURL, username) {
  const email = `${username.toLowerCase()}@example.com`
  const account = { username, email, password: 'readme-pictures' }
  return cookieOf(await ask(apiURL, '', 'POST', '/auth/register', account))
}

// The moments of a habit, oldest first, up to now. +01:00 is the winter time in Oslo.
function momentsOf({ every, at }) {
  const moments = []
  for (let daysAgo = DAYS - 1; daysAgo >= 0; daysAgo -= every) {
    const day = new Date(NOW)
    day.setUTCDate(day.getUTCDate() - daysAgo)
    const moment = new Date(`${day.toISOString().slice(0, 10)}T${at}:00+01:00`)
    if (moment <= new Date(NOW)) {
      moments.push(moment.toISOString())
    }
  }
  return moments
}

async function addDishes(apiURL, cookie, taskId, labels) {
  const ids = {}
  for (const label of new Set(labels)) {
    const { option } = await send(apiURL, cookie, 'POST', `/tasks/${taskId}/options`, { label })
    ids[label] = option.id
  }
  return ids
}

// Returns the login cookie of the person who holds the phone, and the ids of the chores by name.
export async function fillHousehold(apiURL) {
  const cookies = {}
  for (const [person, name] of Object.entries(NAMES)) {
    cookies[person] = await register(apiURL, name)
  }
  const { group } = await send(apiURL, cookies.nora, 'POST', '/group', {
    name: 'The Treehouse',
    timeZone: TIME_ZONE,
    starterChores: true,
  })
  for (const person of ['elias', 'ida']) {
    await send(apiURL, cookies[person], 'POST', '/group/join', { inviteCode: group.inviteCode })
  }

  const { category } = await send(apiURL, cookies.nora, 'POST', '/categories', { name: 'Cats' })
  for (const chore of CAT_CHORES) {
    await send(apiURL, cookies.nora, 'POST', '/tasks', { ...chore, categoryId: category.id })
  }
  const { tasks } = await send(apiURL, cookies.nora, 'GET', '/tasks')
  const choreIds = Object.fromEntries(tasks.map((task) => [task.name, task.id]))

  for (const habit of HABITS) {
    const taskId = choreIds[habit.chore]
    const dishes = habit.dishes ?? []
    const dishIds = await addDishes(apiURL, cookies.nora, taskId, dishes)
    for (const [i, completedAt] of momentsOf(habit).entries()) {
      const person = habit.turns[i % habit.turns.length]
      if (person === null) {
        continue
      }
      const log = { completedAt, selectedOptionId: dishIds[dishes[i % dishes.length]] }
      await send(apiURL, cookies[person], 'POST', `/tasks/${taskId}/complete`, log)
    }
  }
  return { cookie: cookies.nora, choreIds }
}
