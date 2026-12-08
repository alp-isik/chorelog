// Ready-made chore lists. Points are (basePoints or option points) x the
// priority multiplier (low 1, medium 2, high 3).
//
// Priority says how much a chore matters to the household:
// - high: must not be skipped (animals' food and water, bins on pickup day)
// - medium: keeps the home running every week (dishes, laundry, cooking)
// - low: now and then, or deep cleaning
// basePoints is the effort.

// A new household can start with this small, basic list. Demo Household uses it too.
const STARTER_CHORES = [
  {
    category: "Kitchen",
    chores: [
      { name: "Tidy the kitchen", basePoints: 2, priority: "medium" },
      {
        name: "Load and start the dishwasher",
        basePoints: 2,
        priority: "medium",
      },
      { name: "Empty the dishwasher", basePoints: 1, priority: "medium" },
      {
        name: "Cook a meal",
        priority: "medium",
        options: [
          { label: "Breakfast", points: 1 },
          { label: "Lunch", points: 1 },
          { label: "Dinner", points: 2 },
        ],
      },
      { name: "Grocery shopping", basePoints: 2, priority: "medium" },
    ],
  },
  {
    category: "Cleaning",
    chores: [
      { name: "Tidy up", basePoints: 3, priority: "low" },
      { name: "Vacuum", basePoints: 4, priority: "low" },
      { name: "Mop the floors", basePoints: 6, priority: "low" },
    ],
  },
  {
    category: "Bathroom",
    chores: [
      { name: "Clean the toilet", basePoints: 2, priority: "medium" },
      { name: "Clean the shower", basePoints: 1, priority: "medium" },
    ],
  },
  {
    category: "Laundry",
    chores: [
      { name: "Start a wash", basePoints: 1, priority: "medium" },
      { name: "Fold the laundry", basePoints: 3, priority: "medium" },
      { name: "Change the bed sheets", basePoints: 3, priority: "medium" },
    ],
  },
  {
    category: "Trash",
    chores: [
      { name: "Take out the trash", basePoints: 3, priority: "low" },
      { name: "Put the bins out for pickup", basePoints: 1, priority: "high" },
    ],
  },
  {
    category: null,
    chores: [
      {
        name: "Fix something",
        basePoints: 3,
        priority: "low",
        requiresComment: true,
      },
    ],
  },
];

// Alp's own household: the chores from the first ChoreSync (78 chores),
// with plain names, and "pick one" chores turned into options.
const HOME_CHORES = [
  {
    category: "Kitchen",
    chores: [
      { name: "Tidy the kitchen", basePoints: 2, priority: "medium" },
      {
        name: "Load and start the dishwasher",
        basePoints: 2,
        priority: "medium",
      },
      { name: "Empty the dishwasher", basePoints: 1, priority: "medium" },
      { name: "Clean and sort the fridge", basePoints: 6, priority: "low" },
      { name: "Clean the oven", basePoints: 6, priority: "low" },
      { name: "Polish the stove top", basePoints: 3, priority: "low" },
      { name: "Clean the air fryer", basePoints: 3, priority: "low" },
      { name: "Wash the kitchen trash bin", basePoints: 3, priority: "low" },
    ],
  },
  {
    category: "Meals",
    chores: [
      {
        name: "Cook a meal",
        priority: "medium",
        options: [
          { label: "Breakfast", points: 1 },
          { label: "Lunch", points: 1 },
          { label: "Dinner", points: 2 },
        ],
      },
      { name: "Bake bread or a cake", basePoints: 3, priority: "low" },
    ],
  },
  {
    category: "Cleaning",
    chores: [
      {
        name: "Tidy up",
        priority: "low",
        options: [
          { label: "Upstairs", points: 3 },
          { label: "Downstairs", points: 3 },
        ],
      },
      {
        name: "Vacuum",
        priority: "low",
        options: [
          { label: "Upstairs", points: 4 },
          { label: "Downstairs", points: 4 },
          { label: "Stairs", points: 3 },
        ],
      },
      {
        name: "Mop the floors",
        priority: "low",
        options: [
          { label: "Upstairs", points: 10 },
          { label: "Downstairs", points: 10 },
        ],
      },
      { name: "Run Hilda (robot vacuum)", basePoints: 3, priority: "low" },
      { name: "Vacuum and mop the entrance", basePoints: 3, priority: "low" },
      { name: "Wipe the stair rails", basePoints: 2, priority: "low" },
      { name: "Clean the dining chairs", basePoints: 5, priority: "low" },
    ],
  },
  {
    category: "Bathroom",
    chores: [
      { name: "Tidy the bathroom", basePoints: 1, priority: "low" },
      { name: "Clean the shower", basePoints: 1, priority: "medium" },
      { name: "Mop the bathroom floor", basePoints: 2, priority: "medium" },
      { name: "Empty the bathroom bin", basePoints: 1, priority: "low" },
    ],
  },
  {
    category: "Laundry and beds",
    chores: [
      { name: "Start a wash", basePoints: 1, priority: "medium" },
      { name: "Start the dryer", basePoints: 1, priority: "low" },
      { name: "Fold the laundry", basePoints: 3, priority: "medium" },
      { name: "Bring the laundry upstairs", basePoints: 1, priority: "low" },
      { name: "Change the bed sheets", basePoints: 3, priority: "medium" },
      { name: "Make the bed", basePoints: 1, priority: "low" },
    ],
  },
  {
    category: "Cats",
    chores: [
      { name: "Refill the cat food", basePoints: 1, priority: "high" },
      { name: "Refill the food box", basePoints: 1, priority: "high" },
      { name: "Refill the water", basePoints: 1, priority: "high" },
      {
        name: "Litter box",
        priority: "medium",
        options: [
          { label: "Top up the sand", points: 1 },
          { label: "Scoop it", points: 2 },
          { label: "Empty it", points: 2 },
          { label: "Deep clean, floor too", points: 6 },
        ],
      },
      { name: "Refill the sand box", basePoints: 1, priority: "low" },
      { name: "Replace the water filter", basePoints: 2, priority: "low" },
      { name: "Brush a cat", basePoints: 3, priority: "low" },
      { name: "Trim the claws", basePoints: 3, priority: "low" },
      { name: "Shower both cats", basePoints: 10, priority: "low" },
      { name: "Play with the cats", basePoints: 1, priority: "low" },
    ],
  },
  {
    category: "Trash and recycling",
    chores: [
      { name: "Take out the trash", basePoints: 3, priority: "low" },
      { name: "Put in a new trash bag", basePoints: 1, priority: "low" },
      { name: "Put the bins out for pickup", basePoints: 1, priority: "high" },
      { name: "Bring the bins back in", basePoints: 1, priority: "low" },
      { name: "Sort the bottles for pant", basePoints: 2, priority: "low" },
      { name: "Return the pant bottles", basePoints: 4, priority: "low" },
      {
        name: "Take glass and metal to recycling",
        basePoints: 4,
        priority: "low",
      },
      {
        name: "Drive trash to the recycling center",
        basePoints: 4,
        priority: "low",
      },
    ],
  },
  {
    category: "Shopping and errands",
    chores: [
      { name: "Grocery shopping", basePoints: 2, priority: "medium" },
      { name: "Get the mail", basePoints: 1, priority: "low" },
      { name: "Take in a delivery at home", basePoints: 3, priority: "low" },
      { name: "Pick up a parcel", basePoints: 4, priority: "low" },
      { name: "Send off a parcel", basePoints: 4, priority: "low" },
      {
        name: "Dry cleaning: drop off or pick up",
        basePoints: 4,
        priority: "low",
      },
      { name: "Make a sales ad", basePoints: 5, priority: "low" },
      { name: "Hand over a sold item", basePoints: 3, priority: "low" },
    ],
  },
  {
    category: "Outdoors and car",
    chores: [
      { name: "Mow the lawn", basePoints: 6, priority: "low" },
      { name: "Water the garden", basePoints: 2, priority: "low" },
      {
        name: "Other garden work",
        basePoints: 1,
        priority: "low",
        requiresComment: true,
      },
      { name: "Sweep the garage", basePoints: 3, priority: "low" },
      { name: "Clear the snow", basePoints: 2, priority: "medium" },
      { name: "Wash the car", basePoints: 7, priority: "low" },
    ],
  },
  {
    category: "Home care",
    chores: [
      { name: "Water the indoor plants", basePoints: 1, priority: "low" },
      {
        name: "Fix something",
        basePoints: 3,
        priority: "low",
        requiresComment: true,
      },
      {
        name: "Put up or install something",
        basePoints: 3,
        priority: "low",
        requiresComment: true,
      },
      { name: "Empty the vacuum cleaner", basePoints: 1, priority: "low" },
      { name: "Clean the vacuum cleaner", basePoints: 3, priority: "low" },
      {
        name: "Hilda care",
        priority: "low",
        options: [
          { label: "Fill and empty the water", points: 3 },
          { label: "Replace the dust bin", points: 3 },
        ],
      },
      { name: "Charge the doorbell", basePoints: 3, priority: "low" },
      { name: "Fill the soda fridge", basePoints: 1, priority: "low" },
    ],
  },
  {
    category: null,
    chores: [{ name: "Gym time", basePoints: 5, priority: "low" }],
  },
];

module.exports = { STARTER_CHORES, HOME_CHORES };
