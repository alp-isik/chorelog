// Admin: the button under a search with no match: 'Add "litter"'. It opens
// the add form over the list, with the searched name filled in.

import { useState } from 'react'
import { flushSync } from 'react-dom'
import { useFetch } from '../useFetch'
import ChoreSheet from './ChoreSheet'

// onAdded gets the new chore. The button goes away with the search: the part
// that draws it moves the focus on.
export default function AddMissingChore({ name, onAdded }) {
  const [open, setOpen] = useState(false)

  function handleAdded(task) {
    flushSync(() => setOpen(false))
    onAdded(task)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="button-outline mt-3 max-w-full break-words"
      >
        Add "{name}"
      </button>
      {open && <AddSheet name={name} onAdded={handleAdded} onClose={() => setOpen(false)} />}
    </>
  )
}

function AddSheet({ name, onAdded, onClose }) {
  const categories = useFetch('/categories')
  return (
    <ChoreSheet
      sheet={{ mode: 'new', name }}
      categories={categories}
      onAdded={onAdded}
      onClose={onClose}
    />
  )
}
