// Admin: a button outside edit mode that opens the add form over the list: "Add a chore" at
// the end of the list, or 'Add "litter"' under a search with no match, with the searched
// name filled in.

import { useState } from 'react'
import { flushSync } from 'react-dom'
import { useFetch } from '../api/useFetch'
import { PlusIcon } from '../components/icons'
import ChoreSheet from './ChoreSheet'

// name and categoryId (as text): what the form starts with, both can be left out. onAdded
// gets the new chore, and moves the focus on: the button of a search goes away with it.
export default function AddChore({ name, categoryId, onAdded }) {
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
        onClick={() => setSheet({ mode: 'new', name, categoryId })}
        aria-haspopup="dialog"
        className="button-text mt-1"
      >
        <PlusIcon />
        <span className="min-w-0 break-words">{name ? `Add "${name}"` : 'Add a chore'}</span>
      </button>
      {sheet && <AddSheet sheet={sheet} onAdded={handleAdded} onClose={() => setSheet(null)} />}
    </>
  )
}

function AddSheet({ sheet, onAdded, onClose }) {
  const categories = useFetch('/categories')
  return <ChoreSheet sheet={sheet} categories={categories} onAdded={onAdded} onClose={onClose} />
}
