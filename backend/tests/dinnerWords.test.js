// The words that put a dish under a kind of dinner (data/dinnerKinds.js).

const { DINNER_KINDS, isDinner, kindKeyOf } = require('../data/dinnerKinds')

// Real dinners from many kitchens, in English and Norwegian. The rule: first the form on
// the plate, then the main thing. A dish that could go in two places, or that has no
// clear word, goes under Other.
const DINNERS = {
  pasta: [
    'Spaghetti bolognese',
    'Lasagne',
    'Gnocchi with pesto',
    'Mac and cheese',
    'Mantı',
    'Pasta with meatballs',
  ],
  wraps: [
    'Beef tacos',
    'Chicken wraps',
    'Taco wraps',
    'Falafel wrap',
    'Chicken burrito',
    'Quesadillas',
    'Enchiladas',
    'Fredagstaco',
    'Pølse i lompe',
  ],
  pizza: ['Pizza margherita', 'Taco pizza', 'Pizza'],
  soup: [
    'Fiskesuppe',
    'Minestrone',
    'Mercimek çorbası',
    'Chicken ramen',
    'Pho',
    'Pad thai',
    'Fish soup',
    'Chicken noodle soup',
  ],
  stew: [
    'Fårikål',
    'Lapskaus',
    'Finnbiff',
    'Chili con carne',
    'Chicken tikka masala',
    'Dal with rice',
    'Palak paneer',
    'Butter chicken',
    'Thai green curry',
    'Kylling i karri',
    'Kyllinggryte',
  ],
  rice: [
    'Mushroom risotto',
    'Vegetable biryani',
    'Pilav with chickpeas',
    'Fried rice',
    'Stekt ris',
  ],
  meat: [
    'Kjøttkaker i brun saus',
    'Pinnekjøtt',
    'Köfte',
    'Chicken parmesan',
    'Chicken with rice',
    'Kylling med ris',
    'Steak and fries',
    'Svinekoteletter',
  ],
  fish: ['Fiskekaker', 'Fiskegrateng', 'Laks med poteter', 'Fish fingers', 'Fish and chips'],
  bread: ['Veggie burger', 'Cheeseburger', 'Hot dogs', 'Ham and cheese toast', 'Pølse i brød'],
  salad: ['Burrito bowl', 'Poke bowl', 'Halloumi salad', 'Pastasalat'],
  veggies: ['Roasted vegetables', 'Tofu with rice', 'Vegetable stir-fry', 'Ovnsbakte grønnsaker'],
  eggs: ['Menemen', 'Pannekaker', 'Omelette', 'Egg og bacon'],
  takeaway: ['Takeaway', 'Sushi takeaway'],
  leftovers: ['Leftover pizza', 'Rester fra i går'],
  other: [
    'Risengrynsgrøt',
    'Lahmacun',
    'Karnıyarık',
    'Kebab',
    'Börek',
    'Masala dosa',
    'Sushi',
    'Salmon sushi',
    'Gyoza',
    'Stuffed peppers',
    'Eggplant',
    'Butter chiken',
    '',
  ],
}

test.each(Object.entries(DINNERS))('%s', (key, labels) => {
  expect(labels.map((label) => [label, kindKeyOf(label)])).toEqual(
    labels.map((label) => [label, key]),
  )
})

test('the name of each kind goes to that kind', () => {
  expect(DINNER_KINDS.map(({ label }) => kindKeyOf(label))).toEqual(
    DINNER_KINDS.map(({ key }) => key),
  )
})

test('a dinner is found by a whole word, in English and Norwegian', () => {
  const names = ['Make dinner', 'DINNER', 'Lage middag', 'Middagslur', 'Dinnerware', 'Make lunch']

  expect(names.filter(isDinner)).toEqual(['Make dinner', 'DINNER', 'Lage middag'])
})
