// The list of the painted pictures in src/assets/: which original each one comes from, and how cut-art.js
// cuts it out. A new picture gets a line here.

// The category pictures on one original, in a row, level with the text. names: from left to
// right, in src/assets/categories/.
function categories(source, names, height = 56) {
  return names.map((name, part) => ({
    name: `categories/${name}`,
    source,
    parts: names.length,
    part,
    height,
    centered: true,
  }))
}

// name: the picture's folder and file in src/assets/. source: the original's name. A sheet holds
// several pictures in a row: parts is how many, part which one (0 is the first from the left).
// height: the height it is shown at, in px. onPage: false for a picture that no page shows: it
// does not go in sizes.json.
// centered: the picture's weight is in the middle of the file, so a page can set it level with a
// text. The steam over a cup weighs little, so the cup itself is in the middle. height is then the
// height of the whole row on the sheet, so the pictures keep their sizes next to each other. A
// centered picture alone on its original is a sheet of one: parts 1.
// onCard: the drawing stands on a light card, as on an app icon. The card is cut out too, up to the
// dark line around the drawing.
export const PICTURES = [
  { name: 'cats/stretch-day', source: 'cat-stretch-day', height: 88 },
  { name: 'cats/sleep-night', source: 'cat-sleep-night', height: 88 },
  { name: 'pages/login-door', source: 'login-door', height: 104 },
  { name: 'pages/register-key', source: 'register-key-2', height: 104 },
  { name: 'pages/start-boxes', source: 'start-boxes', height: 88 },
  { name: 'pages/points-trophies', source: 'profile-trophies', height: 88 },
  { name: 'pages/manage-toolbox', source: 'manage-toolbox', height: 88 },
  // The clipboard with ticks and a pencil, on History: the household's log book.
  { name: 'pages/stats-clipboard', source: 'chore-clipboard', height: 88 },
  // The fridge with the star chart.
  { name: 'pages/people-fridge', source: 'people-fridge', height: 88 },
  // The cottage in the settings, by day and at night with its lights on.
  { name: 'pages/settings-cottage-day', source: 'settings-cottage', parts: 2, part: 0, height: 88 },
  {
    name: 'pages/settings-cottage-night',
    source: 'settings-cottage',
    parts: 2,
    part: 1,
    height: 88,
  },
  // The sheets of category pictures, from left to right.
  ...categories('categories-a-2', ['cleaning', 'kitchen', 'bathroom', 'laundry']),
  ...categories('categories-b', ['trash', 'cats', 'errands', 'outdoors']),
  // The armchair with a blanket and a plant, next to "Home".
  ...categories('category-home', ['home']),
  // Single pictures of the category library (src/categories/categoryLibrary.js), named after their
  // category. The basket of cleaning things is for "Other".
  ...categories('category-general', ['other']),
  ...categories('category-general-toolbox', ['repairs']),
  ...categories('category-general-plant', ['plants']),
  ...categories('category-general-lamp', ['lights']),
  ...categories('category-general-books', ['homework']),
  // Lower: a full box at the full height looked heavier than the others.
  ...categories('category-general-box', ['mail'], 50),
  ...categories('categories-c', [
    'dishes',
    'cooking',
    'pantry',
    'lunch-box',
    'recycling',
    'compost',
  ]),
  ...categories('categories-d', ['vacuum', 'mopping', 'dusting', 'windows', 'ironing', 'bed']),
  ...categories('categories-e', ['shoes', 'kids', 'toys', 'sewing', 'baby', 'elderly-care']),
  ...categories('categories-f', ['dog', 'fish', 'bird', 'rabbit', 'litter-box', 'vet']),
  ...categories('categories-g', ['garden', 'lawn', 'firewood', 'snow', 'pool', 'bike']),
  ...categories('categories-h', ['car', 'hallway', 'paperwork', 'gym', 'holidays', 'tech']),
  ...categories('categories-rooms', ['office', 'living-room', 'storage']),
  ...categories('category-garage', ['garage']),
  // Lower, so they are as big as the ones on the sheet of rooms.
  ...categories('category-dining-room', ['dining-room'], 49),
  ...categories('category-porch', ['porch'], 50),
  // The calendar with ticked days next to "Your usual" on Chores, level with the category pictures.
  {
    name: 'categories/your-usual',
    source: 'usual-options',
    parts: 4,
    part: 0,
    height: 56,
    centered: true,
  },
  // The clipboard house, the third of the logo options, with no card, so it shows no light box: in
  // the header, and big for the icons (scripts/make-icons.js).
  { name: 'logo/header', source: 'logos', parts: 3, part: 2, height: 32, onCard: true },
  {
    name: 'logo/large',
    source: 'logos',
    parts: 3,
    part: 2,
    height: 140,
    onCard: true,
    onPage: false,
  },
]
