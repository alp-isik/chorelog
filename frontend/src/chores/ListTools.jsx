// The row of tools over the chores: "Show" (or the search field in its place), the search
// icon, and for admins the pencil of edit mode. "Show" says which chores the list has: all
// of them, the ones not done in a while, one category, or in edit mode the archived ones.

import { EditBar, EditSwitch } from '../components/EditMode'
import { CloseIcon, SearchIcon } from '../components/icons'
import WordSelect from '../components/WordSelect'
import StatusMessage from '../messages/StatusMessage'
import { choreViews, EDIT_VIEWS } from './choreViews'

// view: what "Show" picked, of the choices in choreViews.js. search: { isOpen, text, field,
// onType, onToggle }, with field the ref of the input. editMode: { isOn, onToggle, button },
// or null for a member.
export default function ListTools({ tasks, view, onPickView, search, editMode }) {
  const hasChores = tasks.length > 0
  const editing = editMode?.isOn ?? false

  // A member sees no row while the chores load or when there are none.
  if (!hasChores && !editMode) {
    return null
  }

  const views = editing ? EDIT_VIEWS : choreViews(tasks)
  // A picked category that is gone after a reload shows all of them again.
  const pickedView = views.find((item) => item.id === view) ?? views[0]
  // The value of a list is text, and the id of a category is a number.
  const showSelect = (
    <WordSelect
      label="Show chores"
      choices={views.map(({ id, name }) => [String(id), name])}
      value={String(pickedView.id)}
      onPick={(value) => onPickView(views.find(({ id }) => String(id) === value).id)}
      // A category can be one long word: it breaks.
      className="flex-1 basis-40 font-marker text-xl [&>span]:min-w-0 [&>span]:break-words"
    >
      Show: {pickedView.name}
    </WordSelect>
  )
  const searchLabel = search.isOpen ? 'Close search' : 'Search chores'

  return (
    <>
      <EditBar editing={editing}>
        {search.isOpen && (
          <input
            ref={search.field}
            type="search"
            aria-label="Search chores"
            placeholder="Search chores"
            value={search.text}
            onChange={(event) => search.onType(event.target.value)}
            className="field-input min-w-0 flex-1 basis-40"
          />
        )}
        {/* One chore needs no choice. */}
        {!search.isOpen && (editing || tasks.length > 1) && showSelect}
        <div className="ml-auto flex gap-2">
          {hasChores && (
            <button
              type="button"
              onClick={search.onToggle}
              aria-label={searchLabel}
              title={searchLabel}
              className="button-icon"
            >
              {search.isOpen ? <CloseIcon /> : <SearchIcon />}
            </button>
          )}
          {editMode && (
            <EditSwitch ref={editMode.button} editing={editing} onToggle={editMode.onToggle} />
          )}
        </div>
      </EditBar>
      {/* A search in edit mode looks in what "Show" picked, so both are there. */}
      {search.isOpen && editing && <div className="mt-3 flex">{showSelect}</div>}
      {editMode && <StatusMessage text={editing ? 'Edit mode is on.' : null} className="mt-2" />}
    </>
  )
}
