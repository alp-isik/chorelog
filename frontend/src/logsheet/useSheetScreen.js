// Which screen of the log sheet shows: the first one, or the names of an open kind, such as the dishes of
// Pasta. Also what goes with that screen: the picked name, and the field for a name of your own.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useBackStep } from '../components/sheetHistory'
import { opensNames } from './nameOrder'

// The id of the kind that the sheet opens on, or null for the first screen. pickedId: the name
// of the log to log again, or null.
function startKindId(pickedId, options) {
  const startName = options.find((option) => option.id === pickedId)
  if (!startName) {
    return null
  }
  return opensNames(startName, options) ? startName.id : startName.parentId
}

// startId: the name of the log to log again, or null. onLeave runs when another screen opens.
//
// Returns:
// - kind: the open kind, or null on the first screen, also when someone removed it.
// - picked: the name of the log to log again, on the button at the bottom until another screen opens.
// - ownOpen, typed, setTyped: the field for a name of your own, and the text in it.
// - heading, nameField: the refs of the title and of that field.
// - goTo(kindId): opens a kind, or the first screen with null. openOwn: opens the field.
export function useSheetScreen(options, startId, onLeave) {
  const [pickedId, setPickedId] = useState(startId)
  const [kindId, setKindId] = useState(() => startKindId(startId, options))
  const [ownOpen, setOwnOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const heading = useRef(null)
  const nameField = useRef(null)
  const kind = options.find((option) => option.id === kindId) ?? null
  const picked = options.find((option) => option.id === pickedId && option !== kind) ?? null

  function goTo(nextKindId) {
    flushSync(() => {
      setKindId(nextKindId)
      setPickedId(null)
      setOwnOpen(false)
      setTyped('')
      onLeave()
    })
    const sheet = heading.current.closest('dialog')
    sheet.scrollTop = 0
    sheet.querySelector('.sheet-body').scrollTop = 0
    heading.current.focus({ preventScroll: true })
  }

  // The phone's Back goes from a kind to the first screen. The sheet has a step of its own, so it stays.
  useBackStep(kind !== null, () => goTo(null))

  function openOwn() {
    flushSync(() => setOwnOpen(true))
    nameField.current.focus()
  }

  return { kind, picked, ownOpen, typed, setTyped, heading, nameField, goTo, openOwn }
}
