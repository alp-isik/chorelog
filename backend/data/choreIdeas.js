// The chores that the app has ideas for, by the words in their name: "Gym time", "Make
// breakfast". On these a member can start the list, on every other chore only an admin can.
// The ideas are in the app (frontend/src/logsheet/ideas.js). tests/choreIdeas.test.js
// compares the two.

const IDEA_WORDS = [
  'gym',
  'workout',
  'training',
  'exercise',
  'trening',
  'breakfast',
  'frokost',
  'lunch',
  'lunsj',
]

function hasIdeas(choreName) {
  const words = choreName.toLowerCase().split(/[^\p{L}]+/u)
  return words.some((word) => IDEA_WORDS.includes(word))
}

module.exports = { hasIdeas }
