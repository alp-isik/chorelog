// Edit mode of a list, the same everywhere: one round pencil at the right end of the row over the
// list ("Edit list"). While it is on, the same button is filled and its pencil is crossed out
// ("Stop editing"). On a phone, Back turns it off too.

import { useImperativeHandle, useRef } from 'react'
import { useBackStep, useStepKeepsAddress } from '../browser/backSteps'
import { useIsWide } from '../browser/useIsWide'
import { PencilIcon, PencilOffIcon } from './icons'

// The row over the list, with the switch at its end. While edit mode is on, it stays at the top
// of the screen, so the switch is never far. It takes the same height in both modes, so nothing
// under it moves. With large text it wraps, and then it does not stay: it would cover half of a
// small screen. The page around it is the @container.
// isInCard: it is the title of a card (.card-head).
export function EditBar({ editing, isInCard = false, children }) {
  // Here and not in the switch: that one can go away with the same pick.
  useStepKeepsAddress()
  return (
    <div
      className={`heading-row flex-wrap gap-2 ${isInCard ? 'card-head' : ''} ${
        editing ? 'edit-tools sticky top-(--screen-top) z-10 @max-[14rem]:static' : ''
      } ${
        editing && !isInCard
          ? '-mx-5 mt-0 -mb-1 box-content bg-board bg-(image:--grain) px-5 py-1'
          : ''
      }`}
    >
      {children}
    </div>
  )
}

// isInSheet: Back closes the sheet, also in edit mode.
export function EditSwitch({ ref, editing, onToggle, isInSheet = false }) {
  const name = editing ? 'Stop editing' : 'Edit list'
  const isWide = useIsWide()
  const button = useRef(null)
  useImperativeHandle(ref, () => button.current)

  // The focus can be on a button of a row that goes away.
  useBackStep(editing && !isWide && !isInSheet, () => {
    onToggle()
    button.current.focus({ preventScroll: true })
  })

  return (
    <button
      ref={button}
      type="button"
      onClick={onToggle}
      aria-label={name}
      title={name}
      className={`button-icon ${editing ? 'button-icon-on' : ''}`}
    >
      {editing ? <PencilOffIcon /> : <PencilIcon />}
    </button>
  )
}
