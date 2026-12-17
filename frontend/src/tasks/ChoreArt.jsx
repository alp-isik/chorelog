// The small picture next to each chore category heading: the cat's paw
// prints, drawn in code, and a painted picture for the categories of the
// ready-made chore lists. Any other category (Home, Other, one a household
// made) gets the paw prints only. The box has the same size for every
// category, so the list does not jump while a picture loads.

import '../art/drawings.css'
import PageArt from '../art/PageArt'
import PawPrints from '../art/PawPrints'

// The category name in lower case, and its picture in src/assets/art/.
const PICTURES = {
  cleaning: 'category-cleaning',
  kitchen: 'category-kitchen',
  bathroom: 'category-bathroom',
  laundry: 'category-laundry',
  trash: 'category-trash',
  cats: 'category-cats',
  errands: 'category-errands',
  outdoors: 'category-outdoors',
}

export function CategoryArt({ name }) {
  const picture = PICTURES[name.toLowerCase()]

  return (
    <span className="category-art" aria-hidden="true">
      <svg className="drawing category-paws" viewBox="-46 -14 62 52">
        <g transform="scale(-1 1)">
          <PawPrints />
        </g>
      </svg>
      {picture && <PageArt name={picture} className="category-picture" lazy />}
    </span>
  )
}
