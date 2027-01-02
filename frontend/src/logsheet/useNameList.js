// The names of a chore on a sheet, and the pencil that changes them: which names the open screen
// shows, what can be added, and what an admin does to the list. Shared by the three sheets with
// names (LogSheet, CorrectSheet, ChangeNamesSheet). SheetWithNames draws it.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { activeOptions } from '../chores/chorePoints'
import { isSameLabel } from '../chores/optionNames'
import { useStatusText } from '../messages/useStatusText'
import { useShowsPoints } from '../points/pointsShown'
import { freeIdeas } from './ideas'
import { countUses, firstNames, listHasKinds, namesUnder } from './nameOrder'
import { useAddName } from './useAddName'
import { useSheetScreen } from './useSheetScreen'

// What the names on this screen are worth, before the priority, or null when they differ. The
// points of the chore itself count only where a log needs no name.
function usualPointsOf(chore, options, { kind, isFixed, hasKinds }) {
  if (kind) {
    return kind.points
  }
  if (!isFixed || hasKinds) {
    return chore.basePoints
  }
  const [first] = options
  return options.every((option) => option.points === first.points) ? first.points : null
}

// isFixed: only the pencil adds a name. startId: the name that the sheet opens with, or null.
// startsEditing: the pencil is on from the start. isBusy: no tap counts now. onLeave runs when
// another screen opens. onListChanged loads the chores again.
//
// Returns, next to what useSheetScreen returns:
// - options: every name on the list. names, ideas: the ones of this screen. hasKinds: it is a dinner.
// - isEmpty: this screen has no name and no idea. nothingToPick: nor does the whole chore.
// - usualPoints: see usualPointsOf, or null in a household that hides the points.
// - editing, toggleEditing: the pencil. changedName, setChangedName: the name that the small sheet
//   changes, or null.
// - mayAdd: a new name can be added. isNewTyped: the field for one shows, and the typed one is not on
//   the list.
// - add(label) returns the new name, or null. addOnly(label): with the pencil, so it logs nothing.
// - handleNameChanged(text): the small sheet is done. message: what the list says about a change.
export function useNameList(
  chore,
  { isFixed, startId = null, startsEditing = false, isBusy = false, onLeave, onListChanged },
) {
  const showPoints = useShowsPoints()
  const options = activeOptions(chore)
  // Counted when the sheet opens: no name changes its place while it is open.
  const [uses] = useState(() => countUses(options))
  const [editing, setEditing] = useState(startsEditing)
  const [changedName, setChangedName] = useState(null)
  const { adding, addError, setAddError, add: addName } = useAddName(chore, onListChanged)
  const screen = useSheetScreen(options, startId, () => {
    onLeave?.()
    setAddError(null)
  })
  const { kind, ownOpen, typed, setTyped, heading, nameField } = screen
  const message = useStatusText()
  const editSwitch = useRef(null)

  const busy = adding || isBusy
  const hasKinds = listHasKinds(options)
  const names = kind ? namesUnder(kind, options, uses) : firstNames(options, uses)
  const ideas = isFixed ? [] : freeIdeas(chore, options, kind)
  const isEmpty = names.length === 0 && ideas.length === 0
  const nothingToPick = isEmpty && !kind
  // A new name says nothing on a chore like Vacuum. With the pencil it is there, so an admin can
  // give any chore a list. On a list that is still empty, everyone adds the first name.
  const mayAdd = editing || (!isFixed && (!nothingToPick || chore.hasOptions))
  const isNewTyped =
    mayAdd &&
    ownOpen &&
    typed.trim() !== '' &&
    !options.some((option) => isSameLabel(option.label, typed))

  // Where a new name goes. In a kind: under it. On the first screen of a dinner the API
  // picks the kind by the words, and in edit mode the name is a new kind.
  function parentOfNew() {
    if (kind) {
      return { parentId: kind.id }
    }
    return hasKinds && editing ? { parentId: null } : {}
  }

  function add(label) {
    return addName(label, parentOfNew())
  }

  async function addOnly(label) {
    if (busy) {
      return
    }
    const added = await add(label)
    if (!added) {
      return
    }
    flushSync(() => setTyped(''))
    // The button that adds the typed name went away.
    if (document.activeElement === document.body) {
      nameField.current?.focus()
    }
    message.showBriefly(`Added ${added.label}.`)
    // On a fixed list it has no points yet.
    if (isFixed && showPoints) {
      setChangedName(added)
    }
  }

  // The small sheet saved or removed a name. The button of the name may go away with
  // the next list, so the focus goes to the crossed-out pencil, or the title: they stay.
  function handleNameChanged(text) {
    flushSync(() => setChangedName(null))
    message.showBriefly(text)
    onListChanged()
    const stays = editSwitch.current ?? heading.current
    stays.focus({ preventScroll: true })
  }

  return {
    ...screen,
    options,
    names,
    ideas,
    hasKinds,
    isEmpty,
    nothingToPick,
    usualPoints: showPoints ? usualPointsOf(chore, options, { kind, isFixed, hasKinds }) : null,
    editing,
    toggleEditing: () => setEditing((on) => !on),
    editSwitch,
    changedName,
    setChangedName,
    busy,
    addError,
    mayAdd,
    isNewTyped,
    add,
    addOnly,
    handleNameChanged,
    message,
  }
}
