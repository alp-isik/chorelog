// The household in the README pictures: the one that a trial has too (backend/data/exampleHousehold.js).
// fillHousehold sends it all to the API, the way the app does.

import {
  CATS,
  DISHES,
  HOUSEHOLD_NAME,
  PEOPLE,
  exampleLogs,
} from '../../backend/data/exampleHousehold.js'
import { cookieOf } from '../e2e/app-steps.js'

// The moment of the pictures, for the API and for the browser. A fixed one, so the pictures look the
// same until the app changes. Every log counts back from it.
export const NOW = '2026-12-17T19:30:00+01:00'
const TIME_ZONE = 'Europe/Oslo'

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

async function addDishes(apiURL, cookie, taskId, labels) {
  const ids = {}
  for (const label of labels) {
    const { option } = await send(apiURL, cookie, 'POST', `/tasks/${taskId}/options`, { label })
    ids[label] = option.id
  }
  return ids
}

// Returns the login cookie of the person who holds the phone, and the ids of the chores by name.
export async function fillHousehold(apiURL) {
  const cookies = {}
  for (const [person, name] of Object.entries(PEOPLE)) {
    cookies[person] = await register(apiURL, name)
  }
  const { group } = await send(apiURL, cookies.nora, 'POST', '/group', {
    name: HOUSEHOLD_NAME,
    timeZone: TIME_ZONE,
    starterChores: true,
  })
  for (const person of ['elias', 'ida']) {
    await send(apiURL, cookies[person], 'POST', '/group/join', { inviteCode: group.inviteCode })
  }

  const { category } = await send(apiURL, cookies.nora, 'POST', '/categories', {
    name: CATS.category,
  })
  for (const chore of CATS.chores) {
    await send(apiURL, cookies.nora, 'POST', '/tasks', { ...chore, categoryId: category.id })
  }
  const { tasks } = await send(apiURL, cookies.nora, 'GET', '/tasks')
  const choreIds = Object.fromEntries(tasks.map((task) => [task.name, task.id]))

  const dishIds = await addDishes(apiURL, cookies.nora, choreIds['Make dinner'], DISHES)
  for (const { chore, person, dish, completedAt } of exampleLogs(new Date(NOW), TIME_ZONE)) {
    const log = { completedAt, selectedOptionId: dishIds[dish] }
    await send(apiURL, cookies[person], 'POST', `/tasks/${choreIds[chore]}/complete`, log)
  }
  return { cookie: cookies.nora, choreIds }
}
