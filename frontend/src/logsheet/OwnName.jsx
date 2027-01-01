// "Your own" in the log sheet: a field for a name, the names on the list that it finds,
// and a button that adds a new one.

import { useEffect, useRef } from 'react'
import { MAX_OPTION_LABEL } from '../api/limits'
import { isSameLabel } from '../chores/optionNames'
import Form from '../components/Form'
import StatusMessage from '../messages/StatusMessage'
import { NameChips } from './NameButtons'
import { findNames } from './nameOrder'

// fieldRef: to move the focus to the field. typed: the text in it. nameProps: what each
// NameButton gets. onAdd(label) adds a name.
export default function OwnName({ fieldRef, options, typed, onType, nameProps, onAdd }) {
  const { busy, editing, onTap } = nameProps
  const addButton = useRef(null)
  const searching = typed.trim() !== ''
  const found = searching ? findNames(options, typed) : []
  const same = options.find((option) => isSameLabel(option.label, typed))
  const isNew = searching && !same

  // Low in the sheet, the button that adds the typed name would be out of view.
  useEffect(() => {
    if (isNew) {
      addButton.current.scrollIntoView({ block: 'nearest' })
    }
  }, [isNew])

  // Enter: the typed name when it is on the list, or a new one when nothing is like it.
  // With names that are only like it, the person picks.
  function handleEnter() {
    if (same) {
      onTap(same)
    } else if (searching && found.length === 0) {
      onAdd(typed)
    }
  }

  return (
    <>
      <Form onSubmit={handleEnter} className="mt-3">
        <input
          ref={fieldRef}
          type="search"
          autoComplete="off"
          enterKeyHint="done"
          maxLength={MAX_OPTION_LABEL}
          aria-label="What was it?"
          placeholder="What was it?"
          value={typed}
          onChange={(event) => onType(event.target.value)}
          className="field-input"
        />
      </Form>
      <StatusMessage
        text={searching ? `${found.length || 'None'} found.` : null}
        className="sr-only"
      />
      {found.length > 0 && <NameChips options={found} {...nameProps} className="mt-3" />}
      {isNew && (
        <button
          ref={addButton}
          type="button"
          onClick={() => onAdd(typed)}
          aria-disabled={busy}
          className="name-new mt-3 mb-1 w-full scroll-mb-2 py-2.5 text-left"
        >
          Add “{typed.trim()}”{editing ? '' : ' and log it'}
        </button>
      )}
    </>
  )
}
