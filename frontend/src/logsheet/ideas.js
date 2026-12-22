// The ideas that the log sheet shows as dashed chips. Nothing is on the list before a
// tap. For a chore with one level they go by the words in its name. For a kind of dinner
// they go by its key, so they stay when an admin renames the kind.

const CHORE_IDEAS = [
  {
    words: ['gym', 'workout', 'training', 'exercise', 'trening'],
    ideas: ['Push', 'Pull', 'Legs', 'Full body', 'Cardio'],
  },
  {
    words: ['breakfast', 'frokost'],
    ideas: ['Porridge', 'Eggs', 'Bread', 'Yoghurt', 'Pancakes'],
  },
  { words: ['lunch', 'lunsj'], ideas: ['Sandwiches', 'Salad', 'Soup', 'Eggs', 'Leftovers'] },
]

// The keys are the ones of the API (backend/data/dinnerKinds.js).
export const KIND_IDEAS = {
  pasta: ['Bolognese', 'Carbonara', 'Lasagne', 'Pesto pasta'],
  wraps: ['Tacos', 'Chicken wraps', 'Burritos', 'Quesadillas'],
  pizza: ['Homemade pizza', 'Frozen pizza'],
  soup: ['Tomato soup', 'Fish soup', 'Ramen', 'Pad thai'],
  stew: ['Chicken curry', 'Beef stew', 'Chili con carne', 'Dal'],
  rice: ['Fried rice', 'Risotto', 'Biryani'],
  meat: ['Meatballs', 'Roast chicken', 'Sausages', 'Steak'],
  fish: ['Salmon', 'Fish cakes', 'Fish fingers'],
  bread: ['Burgers', 'Sandwiches', 'Hot dogs'],
  salad: ['Caesar salad', 'Poke bowl'],
  veggies: ['Roasted vegetables', 'Tofu', 'Falafel'],
  eggs: ['Omelette', 'Pancakes'],
}

// "Make dinner", "Lage middag": a new chore like this starts with the kinds of dinner.
export function isDinner(choreName) {
  return /(?<!\p{L})(dinner|middag)(?!\p{L})/iu.test(choreName)
}

export function ideasForChore(choreName) {
  const words = choreName.toLowerCase().split(/[^\p{L}]+/u)
  const entry = CHORE_IDEAS.find((item) => item.words.some((word) => words.includes(word)))
  return entry?.ideas ?? []
}

export function ideasForKind(kindKey) {
  return KIND_IDEAS[kindKey] ?? []
}
