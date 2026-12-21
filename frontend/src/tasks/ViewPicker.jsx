// "Show" in the tools row on Chores: which chores the list shows. All of them,
// the ones not done in a while (the oldest last log first), or one category.
// A fold: the row says what shows, with a chevron at the side. A tap opens the
// buttons under the tools row, which wrap onto more lines. They stay open after
// a pick, so you can look through them one by one.

import { FoldIcon } from '../components/icons'

// The row: "Show: Kitchen" and the chevron. choicesId: the id of ViewChoices.
export function ViewButton({ picked, open, onToggle, choicesId }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls={choicesId}
      className="flex min-h-11 min-w-0 flex-1 basis-40 items-center justify-between gap-3 rounded-lg text-left font-marker text-xl font-bold focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-marker"
    >
      <span className="min-w-0 break-words">Show: {picked.name}</span>
      <FoldIcon open={open} />
    </button>
  )
}

// The buttons, one for each choice.
export function ViewChoices({ id, open, views, picked, onPick }) {
  return (
    <fieldset id={id} hidden={!open} className="mt-2">
      <legend className="sr-only">Show chores</legend>
      <div className="flex flex-wrap gap-1.5">
        {views.map((view) => (
          <label key={view.id} className="choice max-w-full px-2.5 py-1 font-marker break-words">
            <input
              type="radio"
              name="view"
              checked={picked.id === view.id}
              onChange={() => onPick(view.id)}
              className="sr-only"
            />
            {view.name}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
