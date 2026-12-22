// The kinds of dinner that "Make dinner" starts with, and the words that place a
// dish under one of them.
//
// One rule: first the form on the plate (a wrap, a pizza, a soup). Only a dish with
// no form of its own goes by its main thing (meat, fish, veggies). A word that is
// not clear is not here: that dish goes under Other, and an admin can move it.

// In the order of a new household. words: English and Norwegian, and a few names
// that are the same everywhere.
const DINNER_KINDS = [
  {
    key: 'pasta',
    label: 'Pasta',
    by: 'form',
    words:
      'pasta, spaghetti, spagetti, lasagne, lasagna, carbonara, bolognese, macaroni, makaroni, mac and cheese, gnocchi, penne, tagliatelle, tortellini, ravioli, manti, mantı',
  },
  {
    key: 'wraps',
    label: 'Tacos and wraps',
    by: 'form',
    words: 'taco, wrap, burrito, quesadilla, enchilada, fajita, pita, lompe, shawarma',
  },
  { key: 'pizza', label: 'Pizza', by: 'form', words: 'pizza, calzone' },
  {
    key: 'soup',
    label: 'Soup and noodles',
    by: 'form',
    words: 'soup, suppe, minestrone, çorba, çorbası, noodle, nudler, ramen, pho, pad thai',
  },
  {
    key: 'stew',
    label: 'Curry and stew',
    by: 'form',
    words:
      'curry, karri, stew, gryte, goulash, gulasj, lapskaus, fårikål, finnbiff, chili con carne, chili sin carne, tikka masala, butter chicken, korma, dal, palak paneer, tagine',
  },
  {
    key: 'rice',
    label: 'Rice',
    by: 'form',
    words: 'rice, ris, risotto, biryani, pilaf, pilav, paella',
  },
  {
    key: 'meat',
    label: 'Meat',
    by: 'main',
    words:
      'meat, kjøtt, meatball, meatloaf, kjøttbolle, kjøttkake, karbonade, chicken, kylling, beef, biff, steak, pork, svin, kotelett, lamb, lam, turkey, kalkun, sausage, pølse, ribbe, ribs, nugget, schnitzel, köfte, kofte',
  },
  {
    key: 'fish',
    label: 'Fish',
    by: 'main',
    words:
      'fish, fisk, fiskekake, fiskebolle, fiskepinne, fiskegrateng, salmon, laks, cod, torsk, tuna, trout, ørret, mackerel, makrell, shrimp, prawn, reker',
  },
  {
    key: 'bread',
    label: 'Burgers and bread',
    by: 'form',
    words: 'burger, sandwich, toast, bread, brød, hot dog, baguette, panini',
  },
  { key: 'salad', label: 'Salad and bowls', by: 'form', words: 'salad, salat, bowl' },
  {
    key: 'veggies',
    label: 'Veggies',
    by: 'main',
    words: 'vegetable, veggie, grønnsak, tofu, falafel, ratatouille',
  },
  {
    key: 'eggs',
    label: 'Eggs and pancakes',
    by: 'form',
    words: 'egg, omelette, omelett, frittata, menemen, shakshuka, pancake, pannekake',
  },
  { key: 'takeaway', label: 'Takeaway', by: 'first', words: 'takeaway, take away, takeout' },
  { key: 'leftovers', label: 'Leftovers', by: 'first', words: 'leftover, rester' },
  // These words are not clear, also next to one that is: "Salmon sushi".
  { key: 'other', label: 'Other', by: 'form', words: 'sushi, porridge, grøt, dumpling, dosa' },
]

// Where dishes go that no word places, and the dishes of a kind that is removed.
const OTHER_KIND = 'other'

// Where in the text the word ends, or -1. A word of 4 letters or more also counts
// at the end of a longer one: "fiskesuppe" is a soup, "cheeseburger" a burger. The
// endings are the plurals of both languages.
function endOf(word, text) {
  const start = word.length >= 4 ? '\\p{L}*' : ''
  const pattern = new RegExp(`(?<!\\p{L})${start}${word}(s|es|r|er)?(?!\\p{L})`, 'gu')
  const last = [...text.matchAll(pattern)].at(-1)
  return last ? last.index + last[0].length : -1
}

// The key of the kind whose word comes last: "Fish soup" is a soup, "Taco pizza" a
// pizza. by: form, main or first.
function lastKind(text, by) {
  let best = { end: -1, key: null }
  for (const kind of DINNER_KINDS.filter((item) => item.by === by)) {
    for (const word of kind.words.split(', ')) {
      const end = endOf(word, text)
      if (end > best.end) {
        best = { end, key: kind.key }
      }
    }
  }
  return best.key
}

// The key of the kind of a dish. What comes after "with" is on the side: "Chicken
// with rice" is chicken. It counts only when nothing before it says more.
function kindKeyOf(label) {
  const text = label.toLowerCase().replaceAll('-', ' ')
  const [dish] = text.split(/ with | med /)
  return (
    lastKind(text, 'first') ??
    lastKind(dish, 'form') ??
    lastKind(dish, 'main') ??
    lastKind(text, 'form') ??
    lastKind(text, 'main') ??
    OTHER_KIND
  )
}

// "Make dinner", "Lage middag": a chore whose list has kinds.
function isDinner(choreName) {
  return /(?<!\p{L})(dinner|middag)(?!\p{L})/iu.test(choreName)
}

module.exports = { DINNER_KINDS, OTHER_KIND, kindKeyOf, isDinner }
