// The ideas that the log sheet shows as dashed chips. Nothing is on the list before a
// tap. For a chore with one level they go by the words in its name. For a kind of dinner
// they go by its key, so they stay when an admin renames the kind.

import { isSameLabel } from '../chores/optionNames'
import { listHasKinds } from './nameOrder'

// Ideas fill a kind up to this many chips. The household's own dishes take their place.
const KIND_CHIPS = 4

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

// "Make dinner", "Lage middag": a new chore like this starts with the kinds of dinner. The word
// stands alone, with no letter before or after it: not "Middagslur".
export function isDinner(choreName) {
  return /(?<!\p{L})(dinner|middag)(?!\p{L})/iu.test(choreName)
}

export function ideasForChore(choreName) {
  const words = choreName.toLowerCase().split(/[^\p{L}]+/u)
  const entry = CHORE_IDEAS.find((item) => item.words.some((word) => words.includes(word)))
  return entry?.ideas ?? []
}

// The ideas for one screen of the sheet, without what is on the list already. kind: the open
// one, or null on the first screen, where a dinner shows only its kinds.
export function freeIdeas(chore, options, kind) {
  const isFree = (name) => !options.some((option) => isSameLabel(option.label, name))
  if (kind) {
    const dishes = options.filter((option) => option.parentId === kind.id)
    const room = Math.max(0, KIND_CHIPS - dishes.length)
    const ideas = KIND_IDEAS[kind.kindKey] ?? []
    return ideas.filter(isFree).slice(0, room)
  }
  return listHasKinds(options) ? [] : ideasForChore(chore.name).filter(isFree)
}
