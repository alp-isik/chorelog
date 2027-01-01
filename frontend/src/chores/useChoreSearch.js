// The search on Chores: { isOpen, text, found, filter, field, type, toggle, showAll, keepFound,
// forgetFound, closeAfterAdd }. text: what is in the field. found: the search before the last log.
// Its chores stay, so Undo stays in view, until the person types again or taps "Show all
// chores". filter: the one of the two that counts now, or ''. field: the ref of the input.
// hasFixedField: on a wide window the field always shows, and the search is open while it looks for
// something. It stays open when that window gets narrow, or the page hides chores and does not say why.

import { useRef } from 'react'
import { flushSync } from 'react-dom'
import { useKeptState } from '../browser/keptPlace'

const NOTHING = { text: '', found: '' }

export function useChoreSearch({ hasFixedField }) {
  const [{ text, found }, setSearch] = useKeptState('search', NOTHING)
  const [isFieldOpen, setIsFieldOpen] = useKeptState('searchOpen', false)
  const field = useRef(null)
  const looksForSomething = text !== '' || found !== ''
  const isOpen = looksForSomething || (!hasFixedField && isFieldOpen)

  // Only while the field still holds this text: after a slow answer, a person who searches for
  // something else is left alone.
  function replace(next) {
    setSearch((current) => (current.text === text ? next : current))
  }

  function type(typed) {
    setSearch({ text: typed, found: '' })
    keepFieldOpen()
  }

  // An empty field stays open too, also one that opened in a wide window.
  function keepFieldOpen() {
    if (!hasFixedField) {
      setIsFieldOpen(true)
    }
  }

  // Opens the field with the focus in it, or closes it and clears the search.
  function toggle() {
    if (isOpen) {
      setSearch(NOTHING)
      setIsFieldOpen(false)
      return
    }
    // Drawn at once, so the phone opens its keyboard for this tap.
    flushSync(() => setIsFieldOpen(true))
    field.current.focus({ preventScroll: true })
  }

  // The button for it goes away: the focus goes to the field.
  function showAll() {
    setSearch(NOTHING)
    keepFieldOpen()
    field.current.focus({ preventScroll: true })
  }

  // After a log: the field is empty again, and the found chores stay.
  function keepFound() {
    if (text.trim() !== '') {
      replace({ text: '', found: text })
    }
  }

  function forgetFound() {
    setSearch((current) => ({ ...current, found: '' }))
  }

  // The chore that was missing is there now. False, and nothing closes, when the person searches
  // for something else by then.
  function closeAfterAdd() {
    if (field.current?.value !== text) {
      return false
    }
    toggle()
    return true
  }

  return {
    isOpen,
    text,
    found,
    filter: text.trim() || found.trim(),
    field,
    type,
    toggle,
    showAll,
    keepFound,
    forgetFound,
    closeAfterAdd,
  }
}
