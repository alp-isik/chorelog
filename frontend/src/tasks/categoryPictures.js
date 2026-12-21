// Which painted picture each chore category of a household gets. No two
// categories of one household share a picture, until there are more categories
// than pictures:
// 1. A category of the ready-made lists ("Kitchen") gets its own picture.
// 2. A name with a known word gets the picture of that word ("Garden shed" the
//    watering can, "Dog walks" the cats' bowl), if no category has it yet.
// 3. Every other category gets the next general picture that no category has.

// Whole words, in any case, also with -s or -es at the end. null for no words.
function wordPattern(words) {
  return words.length > 0 ? new RegExp(`\\b(${words.join('|')})(s|es)?\\b`, 'i') : null
}

// The ready-made headings and their pictures in src/assets/, each with its
// words. The first match wins, so a room comes before a verb like "clean".
const WORD_PICTURES = [
  { name: 'your usual', picture: 'categories/your-usual', words: [] },
  {
    name: 'kitchen',
    picture: 'categories/kitchen',
    words: ['dish', 'cook', 'cooking', 'food', 'meal', 'dinner', 'lunch', 'breakfast'],
  },
  { name: 'bathroom', picture: 'categories/bathroom', words: ['bath', 'toilet', 'shower'] },
  { name: 'laundry', picture: 'categories/laundry', words: ['wash', 'washing', 'clothes'] },
  {
    name: 'trash',
    picture: 'categories/trash',
    words: ['bin', 'recycling', 'garbage', 'rubbish', 'waste'],
  },
  { name: 'cats', picture: 'categories/cats', words: ['cat', 'dog', 'pet'] },
  {
    name: 'errands',
    picture: 'categories/errands',
    words: ['errand', 'shop', 'shopping', 'grocery', 'groceries'],
  },
  {
    name: 'outdoors',
    picture: 'categories/outdoors',
    words: ['outside', 'garden', 'yard', 'lawn', 'plant', 'balcony'],
  },
  { name: 'home', picture: 'categories/home', words: ['house', 'living room'] },
  {
    name: 'cleaning',
    picture: 'categories/cleaning',
    words: ['clean', 'dust', 'dusting', 'vacuum', 'vacuuming', 'mop', 'tidy'],
  },
].map(({ name, picture, words }) => ({
  name,
  picture,
  pattern: wordPattern([name, ...words]),
}))

// The general pictures, in the order the categories take them, with words of
// their own: "Plants" gets the pot when the watering can is taken. The basket
// fits any chore and is for "Other", the chores with no category. It is last,
// so the first 5 never look like "Other".
const BASKET = 'categories/general/basket'
const GENERAL = [
  { picture: 'categories/general/toolbox', words: ['tool', 'fix', 'repair', 'diy'] },
  { picture: 'categories/general/plant', words: ['plant', 'flower', 'houseplant'] },
  { picture: 'categories/general/lamp', words: ['lamp', 'light', 'bulb'] },
  { picture: 'categories/general/books', words: ['book', 'study', 'homework', 'school'] },
  { picture: 'categories/general/box', words: ['box', 'moving', 'storage', 'attic', 'basement'] },
  { picture: BASKET, words: [] },
].map(({ picture, words }) => ({ picture, pattern: wordPattern(words) }))

export const GENERAL_PICTURES = GENERAL.map(({ picture }) => picture)

// The picture of a ready-made heading ("Kitchen", "Your usual"), or null.
function pictureOfName(name) {
  return WORD_PICTURES.find((entry) => entry.name === name.toLowerCase())?.picture ?? null
}

// The picture of a known word in the name, or null.
export function pictureOfWord(name) {
  return [...WORD_PICTURES, ...GENERAL].find(({ pattern }) => pattern?.test(name))?.picture ?? null
}

// The picture for a heading. pictures: the Map of categoryPictures, or null
// while it loads: then only a ready-made heading gets a picture, so no picture
// changes when the list comes. A heading that is no category of the household
// ("All chores") gets the basket.
export function pictureOf(name, pictures) {
  if (!pictures) {
    return pictureOfName(name)
  }
  return pictureOfName(name) ?? pictures.get(name.toLowerCase()) ?? BASKET
}

// A Map from each category name, in lower case, to its picture. categories: the
// household's categories, [{ id, name }]. They go by id, the order they were
// made in: an older category keeps its picture when a new one comes, unless
// the new one has a word for a general picture that the older one took.
export function categoryPictures(categories) {
  const pictures = new Map([['other', BASKET]])
  const taken = new Set()
  const give = (name, picture) => {
    pictures.set(name.toLowerCase(), picture)
    taken.add(picture)
  }
  const byAge = [...categories].sort((a, b) => a.id - b.id)
  const left = () => byAge.filter(({ name }) => !pictures.has(name.toLowerCase()))
  const isFree = (entry) => !taken.has(entry.picture)

  for (const { name } of byAge) {
    const picture = pictureOfName(name)
    if (picture) {
      give(name, picture)
    }
  }
  for (const { name } of left()) {
    const entry = [...WORD_PICTURES, ...GENERAL].find((e) => isFree(e) && e.pattern?.test(name))
    if (entry) {
      give(name, entry.picture)
    }
  }
  // When every general picture is taken, they go round again.
  let turn = 0
  for (const { name } of left()) {
    give(name, GENERAL.find(isFree)?.picture ?? GENERAL_PICTURES[turn++ % GENERAL.length])
  }
  return pictures
}
