// Every painted picture a chore category or a room can have: its file in
// src/assets/categories/ (named after the category it is for, not what it
// shows), a short label for the chooser, and its words. An admin can pick the
// picture (editmode/CategoryPicture.jsx). With no pick, a category gets the first
// picture with a word in its name: a whole word, in any case, also with -s or
// -es at the end. No word, no picture. Two categories may share a picture.
// The API has the same names (backend/data/categoryPictures.js).
// tint: the color of the band behind the title of its card (--room-* in styles/colors-and-sizes.css),
// from the main color of the picture. "Your usual" is no room, so it has none.

// The order is the order of the search, so the more exact pictures come first:
// "Lunch box" is the lunch box, not cooking, and "Car wash" the car.
export const CATEGORY_LIBRARY = [
  { name: 'your-usual', label: 'Calendar', words: ['your usual'] },
  { name: 'other', tint: 'sand', label: 'Anything', words: ['other'] },

  {
    name: 'lunch-box',
    tint: 'yellow',
    label: 'Lunch box',
    words: ['lunch box', 'lunchbox', 'packed lunch'],
  },
  { name: 'dishes', tint: 'blue', label: 'Dishes', words: ['dish', 'dishwasher', 'plate'] },
  { name: 'pantry', tint: 'yellow', label: 'Pantry', words: ['pantry', 'cupboard', 'larder'] },
  {
    name: 'cooking',
    tint: 'rose',
    label: 'Cooking',
    words: ['cook', 'cooking', 'meal', 'dinner', 'lunch', 'breakfast', 'baking'],
  },
  { name: 'kitchen', tint: 'yellow', label: 'Kitchen', words: ['kitchen'] },
  { name: 'compost', tint: 'sand', label: 'Compost', words: ['compost', 'food waste'] },
  {
    name: 'recycling',
    tint: 'blue',
    label: 'Recycling',
    words: ['recycling', 'recycle', 'bottle', 'cardboard'],
  },
  {
    name: 'trash',
    tint: 'blue',
    label: 'Trash',
    words: ['trash', 'bin', 'garbage', 'rubbish', 'waste'],
  },

  { name: 'garage', tint: 'rose', label: 'Garage', words: ['garage', 'carport'] },
  { name: 'car', tint: 'blue', label: 'Car', words: ['car', 'vehicle'] },
  { name: 'bike', tint: 'blue', label: 'Bike', words: ['bike', 'bicycle', 'cycling'] },
  {
    name: 'bathroom',
    tint: 'yellow',
    label: 'Bathroom',
    words: ['bathroom', 'bath', 'toilet', 'shower'],
  },
  { name: 'ironing', tint: 'blue', label: 'Ironing', words: ['ironing', 'iron'] },
  { name: 'sewing', tint: 'peach', label: 'Sewing', words: ['sewing', 'sew', 'mending', 'mend'] },
  { name: 'laundry', tint: 'rose', label: 'Laundry', words: ['laundry', 'washing', 'clothes'] },
  { name: 'vacuum', tint: 'blue', label: 'Vacuum', words: ['vacuum', 'vacuuming', 'hoover'] },
  { name: 'mopping', tint: 'yellow', label: 'Mopping', words: ['mop', 'mopping', 'floor'] },
  { name: 'dusting', tint: 'rose', label: 'Dusting', words: ['dust', 'dusting'] },
  { name: 'windows', tint: 'teal', label: 'Windows', words: ['window'] },
  { name: 'bed', tint: 'blue', label: 'Bed', words: ['bed', 'bedroom', 'bedding', 'sheet'] },

  {
    name: 'baby',
    tint: 'rose',
    label: 'Baby',
    words: ['baby', 'babies', 'nappy', 'nappies', 'diaper'],
  },
  { name: 'toys', tint: 'peach', label: 'Toys', words: ['toy', 'lego'] },
  { name: 'kids', tint: 'peach', label: 'Kids', words: ['kid', 'child', 'children', 'nursery'] },
  {
    name: 'elderly-care',
    tint: 'sand',
    label: 'Elderly care',
    words: ['elderly', 'grandma', 'grandpa', 'grandparent', 'granny'],
  },
  {
    name: 'homework',
    tint: 'blue',
    label: 'Homework',
    words: ['homework', 'school', 'book', 'reading'],
  },

  {
    name: 'litter-box',
    tint: 'teal',
    label: 'Litter box',
    words: ['litter', 'litter box', 'cat sand'],
  },
  { name: 'cats', tint: 'peach', label: 'Cats', words: ['cat', 'kitten'] },
  { name: 'dog', tint: 'rose', label: 'Dog', words: ['dog', 'puppy', 'puppies'] },
  { name: 'fish', tint: 'teal', label: 'Fish', words: ['fish', 'aquarium', 'fish tank'] },
  { name: 'bird', tint: 'yellow', label: 'Bird', words: ['bird', 'budgie', 'parrot'] },
  {
    name: 'rabbit',
    tint: 'peach',
    label: 'Rabbit',
    words: ['rabbit', 'bunny', 'bunnies', 'hamster', 'guinea pig'],
  },
  { name: 'vet', tint: 'teal', label: 'Pets and vet', words: ['vet', 'pet'] },

  { name: 'lawn', tint: 'green', label: 'Lawn', words: ['lawn', 'mow', 'mowing', 'grass'] },
  {
    name: 'garden',
    tint: 'green',
    label: 'Garden',
    words: ['garden', 'gardening', 'weed', 'weeding'],
  },
  { name: 'plants', tint: 'green', label: 'Plants', words: ['plant', 'houseplant', 'flower'] },
  { name: 'firewood', tint: 'sand', label: 'Firewood', words: ['firewood', 'wood', 'fireplace'] },
  { name: 'snow', tint: 'blue', label: 'Snow', words: ['snow', 'shovel', 'winter'] },
  { name: 'pool', tint: 'rose', label: 'Pool', words: ['pool', 'hot tub'] },
  {
    name: 'outdoors',
    tint: 'green',
    label: 'Outdoors',
    words: ['outdoors', 'outside', 'yard', 'balcony'],
  },

  {
    name: 'paperwork',
    tint: 'yellow',
    label: 'Bills and paperwork',
    words: ['bill', 'paperwork', 'tax', 'budget', 'finance'],
  },
  {
    name: 'mail',
    tint: 'sand',
    label: 'Mail and parcels',
    words: ['mail', 'post', 'parcel', 'package', 'delivery', 'moving'],
  },
  {
    name: 'repairs',
    tint: 'rose',
    label: 'Repairs',
    words: ['repair', 'fix', 'tool', 'diy', 'maintenance'],
  },
  { name: 'lights', tint: 'teal', label: 'Lights', words: ['lamp', 'light', 'bulb'] },
  {
    name: 'tech',
    tint: 'blue',
    label: 'Computers and phones',
    words: ['computer', 'laptop', 'phone', 'tech'],
  },
  {
    name: 'gym',
    tint: 'blue',
    label: 'Gym',
    words: ['gym', 'workout', 'exercise', 'fitness', 'sport'],
  },
  {
    name: 'holidays',
    tint: 'peach',
    label: 'Holidays',
    words: ['holiday', 'christmas', 'decoration', 'decorating', 'party', 'birthday'],
  },
  { name: 'shoes', tint: 'yellow', label: 'Shoes', words: ['shoe', 'boot'] },
  {
    name: 'hallway',
    tint: 'rose',
    label: 'Hallway',
    words: ['hallway', 'hall', 'entrance', 'coat'],
  },
  {
    name: 'errands',
    tint: 'sand',
    label: 'Errands',
    words: ['errand', 'shop', 'shopping', 'grocery', 'groceries'],
  },
  // The rooms and places of a home that no picture above is for. Late in the list: "Bike storage" is
  // the bike.
  { name: 'office', tint: 'yellow', label: 'Office', words: ['office', 'study', 'desk'] },
  {
    name: 'living-room',
    tint: 'blue',
    label: 'Living room',
    words: ['living room', 'lounge', 'tv', 'sofa', 'couch'],
  },
  { name: 'dining-room', tint: 'sand', label: 'Dining room', words: ['dining'] },
  {
    name: 'porch',
    tint: 'teal',
    label: 'Porch',
    words: ['porch', 'terrace', 'patio', 'veranda', 'deck'],
  },
  {
    name: 'storage',
    tint: 'sand',
    label: 'Storage',
    words: ['storage', 'basement', 'attic', 'cellar', 'loft'],
  },
  { name: 'home', tint: 'teal', label: 'Home', words: ['home', 'house'] },
  {
    name: 'cleaning',
    tint: 'blue',
    label: 'Cleaning',
    words: ['clean', 'cleaning', 'tidy', 'tidying'],
  },
].map((entry) => ({
  ...entry,
  picture: `categories/${entry.name}`,
  pattern: new RegExp(`\\b(${entry.words.join('|')})(s|es)?\\b`, 'i'),
}))

// The picture of a category or a room, an entry of the library or null. name: its
// name. picked: the name of the picture an admin picked, or null.
export function entryFor(name, picked = null) {
  return (
    CATEGORY_LIBRARY.find((entry) => entry.name === picked) ??
    CATEGORY_LIBRARY.find(({ pattern }) => pattern.test(name)) ??
    null
  )
}
