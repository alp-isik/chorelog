// The top row of Chores: the heading, and round buttons: the search, and for admins the pencil
// of edit mode. The field of an open search takes the place of the heading. On a wide window, the
// field always shows beside the heading.

import { EditBar, EditSwitch } from '../components/EditMode'
import { CloseIcon, SearchIcon } from '../components/icons'
import { useBackStep } from '../components/sheetHistory'
import StatusMessage from '../messages/StatusMessage'
import './board.css'

// heading: the ref of the h1, which takes the focus of the page. hasChores: there is something
// to search. search: what useChoreSearch returns. editMode: { isOn, onToggle, button }, with
// button the ref of the pencil, or null for a member.
export default function ListTools({ heading, hasChores, search, editMode, isWide }) {
  const editing = editMode?.isOn ?? false
  const searchLabel = search.isOpen ? 'Close search' : 'Search chores'
  const isFieldInRow = search.isOpen && !isWide

  // The phone's Back closes the search. The focus goes on from the field that goes away.
  useBackStep(isFieldInRow, () => {
    search.toggle()
    heading.current.focus({ preventScroll: true })
  })

  // The list is there already: on a phone, Enter closes the keyboard over it.
  function handleKeyDown(event) {
    if (event.key === 'Enter' && !isWide) {
      event.target.blur()
    }
  }

  function searchField(className) {
    return (
      <input
        ref={search.field}
        type="search"
        enterKeyHint="search"
        aria-label="Search chores"
        placeholder={isWide ? 'Search' : 'Search chores'}
        value={search.text}
        onChange={(event) => search.type(event.target.value)}
        onKeyDown={handleKeyDown}
        className={`field-input h-11 min-w-0 ${className}`}
      />
    )
  }

  // The cross takes the focus with it when it goes away.
  function clearSearch() {
    search.toggle()
    search.field.current.focus({ preventScroll: true })
  }

  return (
    <>
      <EditBar editing={editing}>
        <div className={isFieldInRow ? 'sr-only' : '@container min-w-0 flex-1 basis-14'}>
          {/* The letters get smaller where the room beside the buttons is small (cqw is 1% of
              it): with large text on a small phone, the word stays on one line. */}
          <h1 ref={heading} tabIndex={-1} className="page-title text-[min(2.25rem,27cqw)]">
            Chores
          </h1>
        </div>
        {isFieldInRow && searchField('flex-1 basis-28')}
        {/* With nothing to search yet, its place stays empty: the first chore brings it. */}
        {isWide && hasChores && (
          <div role="search" className="wide-search">
            <SearchIcon />
            {searchField('rounded-full')}
            {search.isOpen && (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear search"
                title="Clear search"
                className="button-icon button-icon-quiet"
              >
                <CloseIcon />
              </button>
            )}
          </div>
        )}
        {/* In px, so with large text the heading keeps its room beside them. Empty, it would push the
            search off the edge of the list. */}
        <div className="ml-auto flex gap-[8px] empty:hidden [&_.button-icon]:size-[44px] [&_svg]:size-[24px]">
          {hasChores && !isWide && (
            <button
              type="button"
              onClick={search.toggle}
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
