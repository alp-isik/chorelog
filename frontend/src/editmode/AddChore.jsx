// Admin: a button outside edit mode that opens the add form over the list: "Add a chore" at
// the end of the list, or 'Add "litter"' under a search with no match, with the searched
// name filled in.

import { useState } from 'react'
import { flushSync } from 'react-dom'
import { useFetch } from '../api/useFetch'
import { PlusIcon } from '../components/icons'
import { NO_PLACE } from '../rooms/places'
import ChoreSheet from './ChoreSheet'

// chores: the chores of the list. name, category ({ id, name }) and place: what the form starts with, all can be
// left out. place: where the chore is done, in the fields of a chore. onAdded gets the new chore, and moves the
// focus on: the button of a search goes away with it.
export default function AddChore({ chores, name, category, place = NO_PLACE, onAdded }) {
  // The open sheet (see ChoreSheet), or null. A new object each time, so a slow
  // save closes only its own sheet.
  const [sheet, setSheet] = useState(null)

  function handleAdded(chore) {
    flushSync(() => setSheet((current) => (current === sheet ? null : current)))
    onAdded(chore)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setSheet({ mode: 'new', name, category, place })}
        aria-haspopup="dialog"
        className="button-text mt-1"
      >
        <PlusIcon />
        <span className="min-w-0 break-words">{name ? `Add "${name}"` : 'Add a chore'}</span>
      </button>
      {sheet && (
        <AddSheet
          sheet={sheet}
          chores={chores}
          onAdded={handleAdded}
          onClose={() => setSheet(null)}
        />
      )}
    </>
  )
}

function AddSheet(props) {
  const categories = useFetch('/categories')
  return <ChoreSheet {...props} categories={categories} />
}
