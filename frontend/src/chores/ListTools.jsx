// The top row of Chores: the heading, the search icon, and for admins the pencil of edit mode.
// The heading is the choice of what the list has ("Show"): "Chores" for all of them, else the
// name of the pick: the ones not done in a while, one category, or in edit mode the archived
// ones. An open search takes its place.

import { EditBar, EditSwitch } from '../components/EditMode'
import { CloseIcon, SearchIcon } from '../components/icons'
import WordSelect from '../components/WordSelect'
import StatusMessage from '../messages/StatusMessage'
import { choreViews, EDIT_VIEWS } from './choreViews'

// heading: the ref of the h1, which takes the focus of the page. view: what "Show" picked, of
// the choices in choreViews.js. search: { isOpen, text, field, onType, onToggle }, with field
// the ref of the input. editMode: { isOn, onToggle, button }, or null for a member.
export default function ListTools({ heading, tasks, view, onPickView, search, editMode }) {
  const hasChores = tasks.length > 0
  const editing = editMode?.isOn ?? false
  // One chore needs no choice.
  const hasSelect = editing || tasks.length > 1

  const views = editing ? EDIT_VIEWS : choreViews(tasks)
  // A picked category that is gone after a reload shows all of them again.
  const pickedView = views.find((item) => item.id === view) ?? views[0]
  const showsAll = pickedView.id === 'all'
  // The value of a list is text, and the id of a category is a number.
  const showSelect = (
    <WordSelect
      label="Show chores"
      choices={views.map(({ id, name }) => [String(id), name])}
      value={String(pickedView.id)}
      onPick={(value) => onPickView(views.find(({ id }) => String(id) === value).id)}
      // A category can be one long word: it breaks. "Chores" does not, with large text either.
      className={`flex-1 basis-40 font-marker [&>span]:min-w-0 [&>span]:break-words ${showsAll ? 'text-[min(2.25rem,15vw)]/tight' : 'text-xl'}`}
    >
      {showsAll ? 'Chores' : pickedView.name}
    </WordSelect>
  )
  const searchLabel = search.isOpen ? 'Close search' : 'Search chores'
  const headingIsSelect = hasSelect || search.isOpen

  return (
    <>
      <EditBar editing={editing} close>
        {/* The choice or the search field stands in its place. */}
        <h1
          ref={heading}
          tabIndex={-1}
          className={headingIsSelect ? 'sr-only' : 'font-marker text-4xl font-bold'}
        >
          Chores
        </h1>
        {search.isOpen && (
          <input
            ref={search.field}
            type="search"
            aria-label="Search chores"
            placeholder="Search chores"
            value={search.text}
            onChange={(event) => search.onType(event.target.value)}
            className="field-input h-11 min-w-0 flex-1 basis-40"
          />
        )}
        {!search.isOpen && hasSelect && showSelect}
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
      {editMode && <StatusMessage text={editing ? 'Edit mode is on.' : null} className="sr-only" />}
    </>
  )
}
