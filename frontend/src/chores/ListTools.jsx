// The top row of Chores: the heading, and round buttons: the search, and for admins the pencil
// of edit mode. The field of an open search takes the place of the heading.

import { EditBar, EditSwitch } from '../components/EditMode'
import { CloseIcon, SearchIcon } from '../components/icons'
import StatusMessage from '../messages/StatusMessage'

// heading: the ref of the h1, which takes the focus of the page. hasChores: there is something
// to search. search: { isOpen, text, field, onType, onToggle }, with field the ref of the
// input. editMode: { isOn, onToggle, button }, or null for a member.
export default function ListTools({ heading, hasChores, search, editMode }) {
  const editing = editMode?.isOn ?? false
  const searchLabel = search.isOpen ? 'Close search' : 'Search chores'

  return (
    <>
      <EditBar editing={editing} close>
        <div className={search.isOpen ? 'sr-only' : '@container min-w-0 flex-1 basis-14'}>
          {/* The letters get smaller where the room beside the buttons is small (cqw is 1% of
              it): with large text on a small phone, the word stays on one line. */}
          <h1
            ref={heading}
            tabIndex={-1}
            className="font-marker text-[min(2.25rem,27cqw)]/tight font-bold"
          >
            Chores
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
