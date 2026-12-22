// Admin: the button under a search with no match: 'Add "litter"'. It opens
// the add form over the list, with the searched name filled in.

import { useState } from 'react'
import { flushSync } from 'react-dom'
import { useFetch } from '../api/useFetch'
import { PlusIcon } from '../components/icons'
import ChoreSheet from './ChoreSheet'

// onAdded gets the new chore. The button goes away with the search: the part
// that draws it moves the focus on.
export default function AddMissingChore({ name, onAdded }) {
  // The open sheet (see ChoreSheet), or null. A new object each time, so a slow
  // save closes only its own sheet.
  const [sheet, setSheet] = useState(null)

  function handleAdded(task) {
    flushSync(() => setSheet((current) => (current === sheet ? null : current)))
    onAdded(task)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setSheet({ mode: 'new', name })}
        aria-haspopup="dialog"
        className="button-text mt-1"
      >
        <PlusIcon />
        <span className="min-w-0 break-words">Add "{name}"</span>
      </button>
      {sheet && <AddSheet sheet={sheet} onAdded={handleAdded} onClose={() => setSheet(null)} />}
    </>
  )
}

function AddSheet({ sheet, onAdded, onClose }) {
  const categories = useFetch('/categories')
  return <ChoreSheet sheet={sheet} categories={categories} onAdded={onAdded} onClose={onClose} />
}
