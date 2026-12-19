// The small picture right after the name of a chore category: a painted picture
// for "Your usual" and the categories of the ready-made chore lists, and the
// cat's paw prints, drawn in code, for a pet category (Cats, or one a household
// made, like "Dog walks"). Any other category (Home, Other) gets an empty box.
// The box has the same height for every category, so the headings line up and
// the list does not jump while a picture loads.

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
}

// A category about pets: cat, dog or pet as a whole word, also in the plural.
const PET_WORDS = /\b(cats?|dogs?|pets?)\b/i

export function CategoryArt({ name }) {
  const picture = PICTURES[name.toLowerCase()]

  return (
    <span className="category-art" aria-hidden="true">
      {PET_WORDS.test(name) && (
        <svg className="drawing category-paws" viewBox="-46 -14 62 52">
          <g transform="scale(-1 1)">
            <PawPrints />
          </g>
        </svg>
      )}
      {picture && <PageArt name={picture} lazy />}
    </span>
  )
}
