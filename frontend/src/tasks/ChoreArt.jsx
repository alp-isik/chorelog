// The small picture right after the name of a chore category: a painted picture
// for "Your usual" and the categories of the ready-made chore lists, and one
// general picture for every other category (Other, or one a household made). A
// pet category (Cats, or one a household made, like "Dog walks") also gets the
// cat's paw prints, drawn in code. The box has the same height for every
// category, so the headings line up and the list does not jump while a picture
// loads.

import '../art/drawings.css'
import PageArt from '../art/PageArt'
import PawPrints from '../art/PawPrints'

// The heading in lower case, and its picture in src/assets/.
const PICTURES = {
  'your usual': 'categories/your-usual',
  cleaning: 'categories/cleaning',
  kitchen: 'categories/kitchen',
  bathroom: 'categories/bathroom',
  laundry: 'categories/laundry',
  trash: 'categories/trash',
  cats: 'categories/cats',
  errands: 'categories/errands',
  outdoors: 'categories/outdoors',
  home: 'categories/home',
}

// The basket of cleaning things with a notepad: it fits any chore.
const GENERAL_PICTURE = 'categories/general'

// A category about pets: cat, dog or pet as a whole word, also in the plural.
const PET_WORDS = /\b(cats?|dogs?|pets?)\b/i

export function CategoryArt({ name }) {
  const picture = PICTURES[name.toLowerCase()] ?? GENERAL_PICTURE

  return (
    <span className="category-art" aria-hidden="true">
      {PET_WORDS.test(name) && (
        <svg className="drawing category-paws" viewBox="-46 -14 62 52">
          <g transform="scale(-1 1)">
            <PawPrints />
          </g>
        </svg>
      )}
      <PageArt name={picture} lazy />
    </span>
  )
}
