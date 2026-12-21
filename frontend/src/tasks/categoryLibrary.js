// Every painted picture a chore category can have: its file in
// src/assets/categories/ (named after the category it is for, not what it
// shows), a short label for the chooser, and its words. An admin can pick the
// picture (admin/CategoryPicture.jsx). With no pick, a category gets the first
// picture with a word in its name: a whole word, in any case, also with -s or
// -es at the end. No word, no picture. Two categories may share a picture.
// The API has the same names (backend/utils/categoryPictures.js).

// The order is the order of the search, so the more exact pictures come first:
// "Lunch box" is the lunch box, not cooking, and "Car wash" the car.
export const CATEGORY_LIBRARY = [
  { name: 'your-usual', label: 'Calendar', words: ['your usual'] },
  { name: 'other', label: 'Anything', words: ['other'] },

  { name: 'lunch-box', label: 'Lunch box', words: ['lunch box', 'lunchbox', 'packed lunch'] },
  { name: 'dishes', label: 'Dishes', words: ['dish', 'dishwasher', 'plate'] },
  { name: 'pantry', label: 'Pantry', words: ['pantry', 'cupboard', 'larder'] },
  {
    name: 'cooking',
    label: 'Cooking',
    words: ['cook', 'cooking', 'meal', 'dinner', 'lunch', 'breakfast', 'baking'],
  },
  { name: 'kitchen', label: 'Kitchen', words: ['kitchen'] },
  { name: 'compost', label: 'Compost', words: ['compost', 'food waste'] },
  { name: 'recycling', label: 'Recycling', words: ['recycling', 'recycle', 'bottle', 'cardboard'] },
  { name: 'trash', label: 'Trash', words: ['trash', 'bin', 'garbage', 'rubbish', 'waste'] },

  { name: 'car', label: 'Car', words: ['car', 'vehicle'] },
  { name: 'bike', label: 'Bike', words: ['bike', 'bicycle', 'cycling'] },
  { name: 'bathroom', label: 'Bathroom', words: ['bathroom', 'bath', 'toilet', 'shower'] },
  { name: 'ironing', label: 'Ironing', words: ['ironing', 'iron'] },
  { name: 'sewing', label: 'Sewing', words: ['sewing', 'sew', 'mending', 'mend'] },
  { name: 'laundry', label: 'Laundry', words: ['laundry', 'washing', 'clothes'] },
  { name: 'vacuum', label: 'Vacuum', words: ['vacuum', 'vacuuming', 'hoover'] },
  { name: 'mopping', label: 'Mopping', words: ['mop', 'mopping', 'floor'] },
  { name: 'dusting', label: 'Dusting', words: ['dust', 'dusting'] },
  { name: 'windows', label: 'Windows', words: ['window'] },
  { name: 'bed', label: 'Bed', words: ['bed', 'bedroom', 'bedding', 'sheet'] },

  { name: 'baby', label: 'Baby', words: ['baby', 'babies', 'nappy', 'nappies', 'diaper'] },
  { name: 'toys', label: 'Toys', words: ['toy', 'lego'] },
  { name: 'kids', label: 'Kids', words: ['kid', 'child', 'children', 'nursery'] },
  {
    name: 'elderly-care',
    label: 'Elderly care',
    words: ['elderly', 'grandma', 'grandpa', 'grandparent', 'granny'],
  },
  {
    name: 'homework',
    label: 'Homework',
    words: ['homework', 'study', 'school', 'book', 'reading'],
  },

  { name: 'litter-box', label: 'Litter box', words: ['litter', 'litter box', 'cat sand'] },
  { name: 'cats', label: 'Cats', words: ['cat', 'kitten'] },
  { name: 'dog', label: 'Dog', words: ['dog', 'puppy', 'puppies'] },
  { name: 'fish', label: 'Fish', words: ['fish', 'aquarium', 'fish tank'] },
  { name: 'bird', label: 'Bird', words: ['bird', 'budgie', 'parrot'] },
  {
    name: 'rabbit',
    label: 'Rabbit',
    words: ['rabbit', 'bunny', 'bunnies', 'hamster', 'guinea pig'],
  },
  { name: 'vet', label: 'Pets and vet', words: ['vet', 'pet'] },

  { name: 'lawn', label: 'Lawn', words: ['lawn', 'mow', 'mowing', 'grass'] },
  { name: 'garden', label: 'Garden', words: ['garden', 'gardening', 'weed', 'weeding'] },
  { name: 'plants', label: 'Plants', words: ['plant', 'houseplant', 'flower'] },
  { name: 'firewood', label: 'Firewood', words: ['firewood', 'wood', 'fireplace'] },
  { name: 'snow', label: 'Snow', words: ['snow', 'shovel', 'winter'] },
  { name: 'pool', label: 'Pool', words: ['pool', 'hot tub'] },
  {
    name: 'outdoors',
    label: 'Outdoors',
    words: ['outdoors', 'outside', 'yard', 'balcony', 'patio'],
  },

  {
    name: 'paperwork',
    label: 'Bills and paperwork',
    words: ['bill', 'paperwork', 'tax', 'budget', 'finance'],
  },
  {
    name: 'mail',
    label: 'Mail and parcels',
    words: ['mail', 'post', 'parcel', 'package', 'delivery', 'moving'],
  },
  { name: 'repairs', label: 'Repairs', words: ['repair', 'fix', 'tool', 'diy', 'maintenance'] },
  { name: 'lights', label: 'Lights', words: ['lamp', 'light', 'bulb'] },
  { name: 'tech', label: 'Computers and phones', words: ['computer', 'laptop', 'phone', 'tech'] },
  { name: 'gym', label: 'Gym', words: ['gym', 'workout', 'exercise', 'fitness', 'sport'] },
  {
    name: 'holidays',
    label: 'Holidays',
    words: ['holiday', 'christmas', 'decoration', 'decorating', 'party', 'birthday'],
  },
  { name: 'shoes', label: 'Shoes', words: ['shoe', 'boot'] },
  { name: 'hallway', label: 'Hallway', words: ['hallway', 'hall', 'entrance', 'coat'] },
  {
    name: 'errands',
    label: 'Errands',
    words: ['errand', 'shop', 'shopping', 'grocery', 'groceries'],
  },
  { name: 'home', label: 'Home', words: ['home', 'house', 'living room', 'lounge'] },
  {
    name: 'cleaning',
    label: 'Cleaning',
    words: ['clean', 'cleaning', 'tidy', 'tidying'],
  },
].map((entry) => ({
  ...entry,
  picture: `categories/${entry.name}`,
  pattern: new RegExp(`\\b(${entry.words.join('|')})(s|es)?\\b`, 'i'),
}))

// The picture of a category, an entry of the library or null. name: the
// category's. picked: the name of the picture an admin picked, or null.
export function entryFor(name, picked = null) {
  return (
    CATEGORY_LIBRARY.find((entry) => entry.name === picked) ??
    CATEGORY_LIBRARY.find(({ pattern }) => pattern.test(name)) ??
    null
  )
}
