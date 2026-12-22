// The row of tools over the chores: "Show" (or the search field in its place), the search
// icon, and for admins the pencil of edit mode. Under it, the choices of "Show".

import { useId } from 'react'
import { useKeptState } from '../browser/keptPlace'
import { EditBar, EditSwitch } from '../components/EditMode'
import { CloseIcon, SearchIcon } from '../components/icons'
import StatusMessage from '../messages/StatusMessage'
import { choreViews } from './choreViews'
import { ViewButton, ViewChoices } from './ViewPicker'

// view: what "Show" picked. search: { isOpen, text, field, onType, onToggle }, with field
// the ref of the input. editMode: { isOn, onToggle, button }, or null for a member.
export default function ListTools({ tasks, view, onPickView, search, editMode }) {
  const [viewsOpen, setViewsOpen] = useKeptState('viewsOpen', false)
  const choicesId = useId()
  const hasChores = tasks.length > 0
  const editing = editMode?.isOn ?? false

  // A member sees no row while the chores load or when there are none.
  if (!hasChores && !editMode) {
    return null
  }

  // Edit mode has its own chips, and one chore needs no choice.
  const showViews = !search.isOpen && !editing && tasks.length > 1
  const views = choreViews(tasks)
  // A picked category that is gone after a reload shows all of them again.
  const pickedView = views.find((item) => item.id === view) ?? views[0]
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
        {showViews && (
          <ViewButton
            picked={pickedView}
            open={viewsOpen}
            onToggle={() => setViewsOpen((open) => !open)}
            choicesId={choicesId}
          />
        )}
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
      {showViews && (
        <ViewChoices
          id={choicesId}
          open={viewsOpen}
          views={views}
          picked={pickedView}
          onPick={onPickView}
        />
      )}
      {editMode && <StatusMessage text={editing ? 'Edit mode is on.' : null} className="mt-2" />}
    </>
  )
}
