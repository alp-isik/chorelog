// The top row of Chores: the heading, and round buttons: "Show" (which chores the list has),
// the search, and for admins the pencil of edit mode. The heading says what shows: "Chores"
// for all of them, else the pick: the ones not done in a while, one category, or in edit mode
// the archived ones. The field of an open search takes its place.

import { EditBar, EditSwitch } from '../components/EditMode'
import { CloseIcon, FilterIcon, SearchIcon } from '../components/icons'
import PhoneList from '../components/PhoneList'
import StatusMessage from '../messages/StatusMessage'
import { choreViews, EDIT_VIEWS } from './choreViews'

// The letters get smaller where the room beside the buttons is small (cqw is 1% of it): with
// large text or on a small phone, "Chores" and a short pick stay on one line, and no word breaks.
const SHORT_PICK = 12

function headingSize(pick) {
  if (pick === null) {
    return 'text-[min(2.25rem,27cqw)]/tight'
  }
  return pick.length <= SHORT_PICK
    ? 'text-[min(1.75rem,14cqw)]/tight'
    : 'text-[min(1.125rem,20cqw)]/tight'
}

// heading: the ref of the h1, which takes the focus of the page. view: what "Show" picked, of
// the choices in choreViews.js. search: { isOpen, text, field, onType, onToggle }, with field
// the ref of the input. editMode: { isOn, onToggle, button }, or null for a member.
export default function ListTools({ heading, tasks, view, onPickView, search, editMode }) {
  const hasChores = tasks.length > 0
  const editing = editMode?.isOn ?? false
  const views = editing ? EDIT_VIEWS : choreViews(tasks)
  // A search in edit mode looks in what "Show" picked. Else it looks in all chores.
  const searchesAll = search.isOpen && !editing
  // One chore needs no choice.
  const hasFilter = editing || (tasks.length > 1 && !searchesAll)
  // A picked category that is gone after a reload shows all of them again.
  const picked = views.find((item) => item.id === view) ?? views[0]
  const pick = picked.id === 'all' || searchesAll ? null : picked.name
  const filterLabel = editing ? 'Show chores to edit' : 'Show chores'
  const searchLabel = search.isOpen ? 'Close search' : 'Search chores'

  return (
    <>
      <EditBar editing={editing} close>
        <div className={search.isOpen ? 'sr-only' : '@container min-w-0 flex-1 basis-14'}>
          <h1
            ref={heading}
            tabIndex={-1}
            className={`font-marker font-bold break-words ${headingSize(pick)}`}
          >
            {pick ?? 'Chores'}
          </h1>
        </div>
        {search.isOpen && (
          <input
            ref={search.field}
            type="search"
            aria-label="Search chores"
            placeholder="Search chores"
            value={search.text}
            onChange={(event) => search.onType(event.target.value)}
            className="field-input h-11 min-w-0 flex-1 basis-28"
          />
        )}
        {/* In px, so with large text the heading keeps its room beside them. */}
        <div className="ml-auto flex gap-[8px] [&_.button-icon]:size-[44px] [&_svg]:size-[24px]">
          {hasFilter && (
            // Filled while only a part of the chores shows.
            <span
              className={`button-icon has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-marker ${pick ? 'button-icon-on' : ''}`}
            >
              <FilterIcon />
              {/* The value of a list is text, and the id of a category is a number. */}
              <PhoneList
                label={filterLabel}
                title={filterLabel}
                choices={views.map(({ id, name }) => [String(id), name])}
                value={String(picked.id)}
                onPick={(value) => onPickView(views.find(({ id }) => String(id) === value).id)}
              />
            </span>
          )}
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
      {editMode && <StatusMessage text={editing ? 'Edit mode is on.' : null} className="sr-only" />}
    </>
  )
}
