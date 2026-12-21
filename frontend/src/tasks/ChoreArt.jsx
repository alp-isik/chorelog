// The small picture right after the name of a chore category (which one:
// categoryPictures.js), and the cat's paw prints, drawn in code, for a pet
// category (Cats, or one a household made, like "Dog walks"). The box has the
// same height for every category, so the headings line up and the list does
// not jump while a picture loads.

import '../art/drawings.css'
import PageArt from '../art/PageArt'
import PawPrints from '../art/PawPrints'
import { pictureOf } from './categoryPictures'

// A category about pets: cat, dog or pet as a whole word, also in the plural.
const PET_WORDS = /\b(cats?|dogs?|pets?)\b/i

// pictures: the household's pictures (useCategoryPictures), or null while they load.
export function CategoryArt({ name, pictures }) {
  const picture = pictureOf(name, pictures)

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
