// The picture of a category or a room in its form: a button with the picture, which
// opens a sheet with the whole library. A tap on a picture picks it and closes
// the sheet. The arrow keys pick too, and Enter closes. "By the name" goes back
// to the picture the app picks by the words in the name.

import { useState } from 'react'
import PageArt from '../art/PageArt'
import { CATEGORY_LIBRARY, entryFor } from '../categories/categoryLibrary'
import { PlusIcon, TickIcon } from '../components/icons'
import Sheet from '../components/Sheet'

// name: what is typed in the form. picked: the name of a picture, or null for
// the one by the name.
export default function CategoryPicture({ name, picked, onPick }) {
  const [open, setOpen] = useState(false)
  const shown = entryFor(name, picked)

  return (
    <div>
      <span aria-hidden="true" className="block font-bold">
        Picture
      </span>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={shown ? `Picture: ${shown.label}` : 'Pick a picture'}
        title="Pick a picture"
        className="picture-tile mt-1 h-12 w-14 rounded-lg border-2 border-ink bg-paper focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker"
      >
        {shown ? <PageArt key={shown.picture} name={shown.picture} /> : <PlusIcon />}
      </button>
      {open && (
        <PictureSheet name={name} picked={picked} onPick={onPick} onClose={() => setOpen(false)} />
      )}
    </div>
  )
}

function PictureSheet({ name, picked, onPick, onClose }) {
  const byName = entryFor(name, null)

  let pickText = 'No picture fits this name.'
  if (byName) {
    pickText = 'The app picks it.'
  } else if (!name.trim()) {
    pickText = 'The app picks it when there is a name.'
  }

  // The sheet is inside the form: Enter must not send that.
  function handleKeyDown(event) {
    if (event.key === 'Enter' && event.target.type === 'radio') {
      event.preventDefault()
      onClose()
    }
  }

  return (
    <Sheet title="Pick a picture" onClose={onClose}>
      <fieldset onKeyDown={handleKeyDown} className="mt-4 min-w-0">
        <legend className="sr-only">Picture</legend>
        <PictureChoice
          label="By the name"
          checked={picked === null}
          onPick={() => onPick(null)}
          onClose={onClose}
          className="flex flex-wrap items-center gap-x-3 p-2"
        >
          <span className="min-w-0 flex-1 basis-32">
            <span className="block font-bold">By the name</span>
            <span className="block text-muted">{pickText}</span>
          </span>
          <span className="picture-tile h-12 w-14 shrink-0">
            {byName && <PageArt name={byName.picture} />}
          </span>
        </PictureChoice>
        <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(3.75rem,1fr))] gap-2">
          {CATEGORY_LIBRARY.map((entry) => (
            <PictureChoice
              key={entry.name}
              label={entry.label}
              checked={picked === entry.name}
              onPick={() => onPick(entry.name)}
              onClose={onClose}
              className="picture-tile aspect-square p-1.5"
            >
              <PageArt name={entry.picture} lazy />
            </PictureChoice>
          ))}
        </div>
      </fieldset>
    </Sheet>
  )
}

function PictureChoice({ label, checked, onPick, onClose, className, children }) {
  // detail is 0 for a pick with the arrow keys: more may follow, so the sheet stays.
  function handleClick(event) {
    if (event.detail > 0) {
      onClose()
    }
  }

  return (
    <label
      title={label}
      className={`relative rounded-lg border-2 border-ink/20 has-checked:border-marker has-checked:bg-paper has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-marker ${className}`}
    >
      {children}
      {checked && (
        <span className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-marker text-on-marker">
          <TickIcon />
        </span>
      )}
      {/* Over the whole tile, so the tap lands on it. */}
      <input
        type="radio"
        name="category-picture"
        aria-label={label}
        checked={checked}
        onChange={onPick}
        onClick={handleClick}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </label>
  )
}
