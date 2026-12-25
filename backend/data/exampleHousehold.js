// An invented household: 3 people, and who did what in the last 5 weeks. A trial starts with it
// (services/trial.js), and so do the README pictures (frontend/scripts/readme-household.js).

const { DateTime } = require('luxon')

const HOUSEHOLD_NAME = 'The Treehouse'
const DAYS = 35

// nora is the one who holds the phone, and the owner.
const PEOPLE = { nora: 'Nora', elias: 'Elias', ida: 'Ida' }

// Besides the starter chores (choreLists.js).
const CATS = {
  category: 'Cats',
  chores: [
    { name: 'Feed the cats', basePoints: 1, priority: 'high' },
    { name: 'Clean the litter box', basePoints: 2, priority: 'medium' },
  ],
}

const DISHES = [
  'Tacos',
  'Carbonara',
  'Tomato soup',
  'Lasagne',
  'Salmon',
  'Homemade pizza',
  'Chicken wraps',
  'Chicken curry',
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
    dishes: DISHES,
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

// The logs of all habits up to now, with the times above in the household's time zone:
// [{ chore, person, dish, completedAt }]. dish: only on Make dinner.
function exampleLogs(now, timeZone) {
  const today = DateTime.fromJSDate(now, { zone: timeZone })
  const logs = []
  for (const { chore, every, at, turns, dishes = [] } of HABITS) {
    const [hour, minute] = at.split(':').map(Number)
    for (let turn = 0; turn * every < DAYS; turn += 1) {
      const day = today.minus({ days: DAYS - 1 - turn * every })
      const completedAt = day.set({ hour, minute, second: 0, millisecond: 0 }).toJSDate()
      const person = turns[turn % turns.length]
      if (person !== null && completedAt <= now) {
        logs.push({ chore, person, dish: dishes[turn % dishes.length], completedAt })
      }
    }
  }
  return logs
}

module.exports = { HOUSEHOLD_NAME, PEOPLE, CATS, DISHES, exampleLogs }
