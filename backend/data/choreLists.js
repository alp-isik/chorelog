// Ready-made chore lists. Points are (basePoints or option points) x the
// priority multiplier (low 1, medium 2, high 3).
//
// Priority says how much a chore matters to the household:
// - high: must not be skipped (animals' food and water, bins on pickup day)
// - medium: keeps the home running every week (dishes, laundry, cooking)
// - low: now and then, or deep cleaning
// basePoints is the effort.

// A meal chore starts with no dishes, because they differ per home. Members
// add them in the log sheet, or log the meal without one, at the chore's
// basePoints. Dinner starts with kinds, like Pasta and Soup (data/dinnerKinds.js).
const MEAL = { options: [], membersAddOptions: true }
const DINNER = { ...MEAL, withKinds: true }

// Where a chore is done (roomScope in models/Chore.js). Vacuuming one room is 1 point.
const WHOLE_HOME = { roomScope: 'home', roomPoints: 1 }
const BATHROOM = { roomScope: 'kind', roomKind: 'bathroom' }
const KITCHEN = { roomScope: 'kind', roomKind: 'kitchen' }
const LAUNDRY_ROOM = { roomScope: 'kind', roomKind: 'laundry-room' }
const BEDROOM = { roomScope: 'kind', roomKind: 'bedroom' }

// A new household can start with this basic list: what most homes have. What only some have is an
// idea in the form of a new chore (frontend/src/editmode/newChoreIdeas.js).
const STARTER_CHORES = [
  {
    category: 'Kitchen',
    chores: [
      { name: 'Tidy the kitchen', basePoints: 2, priority: 'medium', ...KITCHEN },
      {
        name: 'Load and start the dishwasher',
        basePoints: 2,
        priority: 'medium',
        ...KITCHEN,
      },
      { name: 'Empty the dishwasher', basePoints: 1, priority: 'medium', ...KITCHEN },
      { name: 'Wash the dishes', basePoints: 2, priority: 'medium', ...KITCHEN },
      { name: 'Make breakfast', basePoints: 1, priority: 'medium', ...MEAL, ...KITCHEN },
      { name: 'Make lunch', basePoints: 1, priority: 'medium', ...MEAL, ...KITCHEN },
      { name: 'Make dinner', basePoints: 3, priority: 'medium', ...DINNER, ...KITCHEN },
      { name: 'Clean the fridge', basePoints: 6, priority: 'low', ...KITCHEN },
      { name: 'Clean the oven', basePoints: 6, priority: 'low', ...KITCHEN },
    ],
  },
  {
    category: 'Cleaning',
    chores: [
      { name: 'Make the bed', basePoints: 1, priority: 'low', ...BEDROOM },
      { name: 'Tidy up', basePoints: 3, priority: 'low', ...WHOLE_HOME },
      { name: 'Vacuum', basePoints: 4, priority: 'low', ...WHOLE_HOME },
      { name: 'Mop the floors', basePoints: 6, priority: 'low', ...WHOLE_HOME },
      { name: 'Dust', basePoints: 3, priority: 'low', ...WHOLE_HOME },
      { name: 'Wipe the surfaces', basePoints: 3, priority: 'low', ...WHOLE_HOME },
    ],
  },
  {
    category: 'Bathroom',
    chores: [
      { name: 'Clean the toilet', basePoints: 2, priority: 'medium', ...BATHROOM },
      { name: 'Clean the shower', basePoints: 2, priority: 'medium', ...BATHROOM },
      { name: 'Clean the sink and mirror', basePoints: 1, priority: 'medium', ...BATHROOM },
    ],
  },
  {
    category: 'Laundry',
    chores: [
      { name: 'Start a wash', basePoints: 1, priority: 'medium', ...LAUNDRY_ROOM },
      { name: 'Hang up the laundry', basePoints: 1, priority: 'medium', ...LAUNDRY_ROOM },
      { name: 'Fold the laundry', basePoints: 3, priority: 'medium', ...LAUNDRY_ROOM },
      { name: 'Change the bed sheets', basePoints: 3, priority: 'medium', ...BEDROOM },
    ],
  },
  {
    category: 'Trash',
    chores: [
      { name: 'Take out the trash', basePoints: 3, priority: 'low' },
      { name: 'Put the bins out for pickup', basePoints: 1, priority: 'high' },
    ],
  },
  {
    category: 'Shopping',
    chores: [{ name: 'Grocery shopping', basePoints: 3, priority: 'medium' }],
  },
  {
    category: null,
    chores: [
      { name: 'Clean the windows', basePoints: 6, priority: 'low' },
      { name: 'Water the plants', basePoints: 1, priority: 'low' },
      {
        name: 'Fix something',
        basePoints: 3,
        priority: 'low',
        requiresNote: true,
      },
      { name: 'Bills and bookings', basePoints: 2, priority: 'low' },
    ],
  },
]

// The pets that a household can say it has when it starts.
const PETS = ['cat', 'dog', 'other']

// pet: only for a home with this one. The others are for any pet.
const PET_CHORES = [
  { name: 'Feed the pet', basePoints: 1, priority: 'high' },
  { name: 'Walk the dog', basePoints: 2, priority: 'medium', pet: 'dog' },
  { name: 'Clean the litter box', basePoints: 2, priority: 'medium', pet: 'cat' },
]

// The chores for these pets, as a list like the others. pets: some of PETS.
function petChoreList(pets) {
  if (pets.length === 0) {
    return []
  }
  const chores = PET_CHORES.filter(({ pet }) => !pet || pets.includes(pet)).map(
    ({ name, basePoints, priority }) => ({ name, basePoints, priority }),
  )
  return [{ category: 'Pets', chores }]
}

module.exports = { STARTER_CHORES, PETS, petChoreList }
