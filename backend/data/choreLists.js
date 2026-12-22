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

// A new household can start with this small, basic list. Demo Household uses it too.
const STARTER_CHORES = [
  {
    category: 'Kitchen',
    chores: [
      { name: 'Tidy the kitchen', basePoints: 2, priority: 'medium' },
      {
        name: 'Load and start the dishwasher',
        basePoints: 2,
        priority: 'medium',
      },
      { name: 'Empty the dishwasher', basePoints: 1, priority: 'medium' },
      { name: 'Wash the dishes', basePoints: 2, priority: 'medium' },
      { name: 'Make breakfast', basePoints: 1, priority: 'medium', ...MEAL },
      { name: 'Make lunch', basePoints: 1, priority: 'medium', ...MEAL },
      { name: 'Make dinner', basePoints: 3, priority: 'medium', ...DINNER },
      { name: 'Grocery shopping', basePoints: 3, priority: 'medium' },
    ],
  },
  {
    category: 'Cleaning',
    chores: [
      { name: 'Tidy up', basePoints: 3, priority: 'low' },
      { name: 'Vacuum', basePoints: 4, priority: 'low' },
      { name: 'Mop the floors', basePoints: 6, priority: 'low' },
      { name: 'Dust', basePoints: 3, priority: 'low' },
    ],
  },
  {
    category: 'Bathroom',
    chores: [
      { name: 'Clean the toilet', basePoints: 2, priority: 'medium' },
      { name: 'Clean the shower', basePoints: 2, priority: 'medium' },
    ],
  },
  {
    category: 'Laundry',
    chores: [
      { name: 'Start a wash', basePoints: 1, priority: 'medium' },
      { name: 'Hang up the laundry', basePoints: 1, priority: 'medium' },
      { name: 'Fold the laundry', basePoints: 3, priority: 'medium' },
      { name: 'Change the bed sheets', basePoints: 3, priority: 'medium' },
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
    category: null,
    chores: [
      { name: 'Water the plants', basePoints: 1, priority: 'low' },
      {
        name: 'Fix something',
        basePoints: 3,
        priority: 'low',
        requiresComment: true,
      },
    ],
  },
]

// For a household that says it has a pet when it starts. The names fit every pet: a home
// with a cat archives Walk.
const PET_CHORES = [
  {
    category: 'Pets',
    chores: [
      { name: 'Feed', basePoints: 1, priority: 'high' },
      { name: 'Walk', basePoints: 2, priority: 'medium' },
    ],
  },
]

// The chores of our own household. Chores done every day stay one tap. Rare
// steps of the same job are one chore with options (Log opens the log sheet).
const HOME_CHORES = [
  {
    category: 'Kitchen',
    chores: [
      { name: 'Tidy the kitchen', basePoints: 2, priority: 'medium' },
      {
        name: 'Load and start the dishwasher',
        basePoints: 2,
        priority: 'medium',
      },
      { name: 'Empty the dishwasher', basePoints: 1, priority: 'medium' },
      { name: 'Make breakfast', basePoints: 1, priority: 'medium', ...MEAL },
      { name: 'Make lunch', basePoints: 1, priority: 'medium', ...MEAL },
      { name: 'Make dinner', basePoints: 3, priority: 'medium', ...DINNER },
      { name: 'Bake bread or a cake', basePoints: 3, priority: 'low' },
      {
        name: 'Kitchen deep clean',
        priority: 'low',
        options: [
          { label: 'Clean and sort the fridge', points: 6 },
          { label: 'Clean the oven', points: 6 },
          { label: 'Polish the stove top', points: 3 },
          { label: 'Clean the air fryer', points: 3 },
          { label: 'Wash the trash bin', points: 3 },
        ],
      },
    ],
  },
  {
    category: 'Cleaning',
    chores: [
      {
        name: 'Tidy up',
        priority: 'low',
        options: [
          { label: 'Upstairs', points: 3 },
          { label: 'Downstairs', points: 3 },
        ],
      },
      {
        name: 'Vacuum',
        priority: 'low',
        options: [
          { label: 'Upstairs', points: 4 },
          { label: 'Downstairs', points: 4 },
          { label: 'Stairs', points: 3 },
        ],
      },
      {
        name: 'Mop the floors',
        priority: 'low',
        options: [
          { label: 'Upstairs', points: 6 },
          { label: 'Downstairs', points: 6 },
        ],
      },
      { name: 'Vacuum and mop the entrance', basePoints: 3, priority: 'low' },
      { name: 'Wipe the stair rails', basePoints: 2, priority: 'low' },
      { name: 'Clean the dining chairs', basePoints: 5, priority: 'low' },
      {
        name: 'Hilda (robot vacuum)',
        priority: 'low',
        options: [
          { label: 'Run her', points: 1 },
          { label: 'Fill and empty the water', points: 2 },
          { label: 'Replace the dust bin', points: 1 },
        ],
      },
      {
        name: 'Vacuum cleaner care',
        priority: 'low',
        options: [
          { label: 'Empty it', points: 1 },
          { label: 'Clean it', points: 3 },
        ],
      },
    ],
  },
  {
    category: 'Bathroom',
    chores: [
      { name: 'Clean the toilet', basePoints: 2, priority: 'medium' },
      { name: 'Clean the shower', basePoints: 2, priority: 'medium' },
      { name: 'Mop the bathroom floor', basePoints: 2, priority: 'medium' },
      { name: 'Tidy the bathroom', basePoints: 1, priority: 'low' },
      { name: 'Empty the bathroom bin', basePoints: 1, priority: 'low' },
    ],
  },
  {
    category: 'Laundry',
    chores: [
      { name: 'Start a wash', basePoints: 1, priority: 'medium' },
      { name: 'Start the dryer', basePoints: 1, priority: 'low' },
      { name: 'Fold the laundry', basePoints: 3, priority: 'medium' },
      { name: 'Bring the laundry upstairs', basePoints: 1, priority: 'low' },
      { name: 'Change the bed sheets', basePoints: 3, priority: 'medium' },
      { name: 'Make the bed', basePoints: 1, priority: 'low' },
    ],
  },
  {
    category: 'Cats',
    chores: [
      { name: 'Refill the cat food', basePoints: 1, priority: 'high' },
      { name: 'Refill the water', basePoints: 1, priority: 'high' },
      {
        name: 'Litter box',
        priority: 'medium',
        options: [
          { label: 'Top up the sand', points: 1 },
          { label: 'Scoop it', points: 1 },
          { label: 'Empty it', points: 3 },
          { label: 'Deep clean, floor too', points: 6 },
        ],
      },
      { name: 'Replace the water filter', basePoints: 2, priority: 'low' },
      { name: 'Brush a cat', basePoints: 3, priority: 'low' },
      { name: 'Trim the claws', basePoints: 3, priority: 'low' },
      { name: 'Bathe the cats', basePoints: 10, priority: 'low' },
      { name: 'Play with the cats', basePoints: 1, priority: 'low' },
    ],
  },
  {
    category: 'Trash',
    chores: [
      { name: 'Take out the trash', basePoints: 3, priority: 'low' },
      { name: 'Put the bins out for pickup', basePoints: 1, priority: 'high' },
      { name: 'Bring the bins back in', basePoints: 1, priority: 'low' },
      {
        name: 'Recycling',
        priority: 'low',
        options: [
          { label: 'Sort the bottles for pant', points: 2 },
          { label: 'Return the pant bottles', points: 4 },
          { label: 'Glass and metal to recycling', points: 4 },
          { label: 'Drive to the recycling center', points: 4 },
        ],
      },
    ],
  },
  {
    category: 'Errands',
    chores: [
      { name: 'Grocery shopping', basePoints: 3, priority: 'medium' },
      { name: 'Get the mail', basePoints: 1, priority: 'low' },
      {
        name: 'Parcels',
        priority: 'low',
        options: [
          { label: 'Take in a delivery at home', points: 1 },
          { label: 'Pick up a parcel', points: 4 },
          { label: 'Send off a parcel', points: 4 },
        ],
      },
      {
        name: 'Dry cleaning: drop off or pick up',
        basePoints: 4,
        priority: 'low',
      },
      {
        name: 'Selling things',
        priority: 'low',
        options: [
          { label: 'Make a sales ad', points: 5 },
          { label: 'Hand over a sold item', points: 3 },
        ],
      },
    ],
  },
  {
    category: 'Outdoors',
    chores: [
      {
        name: 'Garden',
        priority: 'low',
        options: [
          { label: 'Mow the lawn', points: 6 },
          { label: 'Water the garden', points: 2 },
        ],
      },
      {
        name: 'Other garden work',
        basePoints: 3,
        priority: 'low',
        requiresComment: true,
      },
      { name: 'Sweep the garage', basePoints: 3, priority: 'low' },
      { name: 'Clear the snow', basePoints: 3, priority: 'medium' },
      { name: 'Wash the car', basePoints: 7, priority: 'low' },
    ],
  },
  {
    category: 'Home',
    chores: [
      { name: 'Water the indoor plants', basePoints: 1, priority: 'low' },
      {
        name: 'Fix or install something',
        basePoints: 3,
        priority: 'low',
        requiresComment: true,
      },
      { name: 'Charge the doorbell', basePoints: 1, priority: 'low' },
      { name: 'Fill the soda fridge', basePoints: 1, priority: 'low' },
    ],
  },
  {
    category: null,
    chores: [
      {
        name: 'Gym time',
        basePoints: 5,
        priority: 'low',
        options: [
          { label: 'Push', points: 5 },
          { label: 'Pull', points: 5 },
          { label: 'Legs', points: 5 },
          { label: 'Cardio', points: 3 },
        ],
        membersAddOptions: true,
      },
    ],
  },
]

module.exports = { STARTER_CHORES, PET_CHORES, HOME_CHORES }
