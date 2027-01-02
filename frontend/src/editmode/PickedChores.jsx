// Under the chores in edit mode: what an admin can do with the picked ones together, in a bar that floats
// over the end of the list. Archive needs no question, as each one stays in its place with "Bring
// back". Move and Points open a sheet.
//
// A second try after a lost answer is safe: each change only says what the chores are after it. The ticks
// and the sheet stay for it, and the list loads again when the person goes on without one.

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest, isNoAnswer } from '../api/request'
import { useSave } from '../api/useSave'
import '../components/pick-rows.css'
import Sheet from '../components/Sheet'
import ErrorMessage from '../messages/ErrorMessage'
import LoadFailed from '../messages/LoadFailed'
import { useShowsPoints } from '../points/pointsShown'
import { useHome } from '../rooms/useHome'
import MovePickedSheet from './MovePickedSheet'
import { changedText, namesOf } from './pickedEdits'
import PickedPointsSheet from './PickedPointsSheet'

// picked: the chores with a tick. categories: from useFetch. onArchive(chores): archives them, and says
// it. onSaved(chores): after a change that worked, their ticks go. onChanged(message): loads the list again.
export default function PickedChores({ picked, categories, onArchive, onSaved, onChanged }) {
  const { error, setError, saving, save } = useSave()
  const home = useHome()
  const showPoints = useShowsPoints()
  // 'move', 'points' or null.
  const [sheet, setSheet] = useState(null)
  // No answer came, so the list on the screen can be an old one.
  const mayBeSaved = useRef(false)
  const hasPicks = picked.length > 0

  // The last one lost its tick.
  if (!hasPicks && (sheet || error)) {
    setSheet(null)
    setError(null)
  }

  function loadIfMaybeSaved() {
    if (mayBeSaved.current) {
      mayBeSaved.current = false
      onChanged()
    }
  }

  // No chore has a tick any more. Also when edit mode ends, or the page goes to the archived ones.
  const arePicksGone = useRef(true)
  const handlePicksGone = useEffectEvent(loadIfMaybeSaved)
  useEffect(() => {
    if (!hasPicks) {
      return
    }
    arePicksGone.current = false
    return () => {
      arePicksGone.current = true
      handlePicksGone()
    }
  }, [hasPicks])

  // isGone: a ref that says if the person went on without an answer: the ticks are gone, or the sheet
  // that sends (useIsGone).
  async function send(request, isGone) {
    try {
      const answer = await request()
      mayBeSaved.current = false
      return answer
    } catch (failed) {
      mayBeSaved.current ||= isNoAnswer(failed)
      if (isGone.current) {
        loadIfMaybeSaved()
      }
      throw failed
    }
  }

  async function archive() {
    const isDone = await save(
      () => send(() => onArchive(picked), arePicksGone),
      `Could not archive ${namesOf(picked)}.`,
    )
    if (isDone) {
      onSaved(picked)
    }
  }

  function open(name) {
    if (!saving) {
      setError(null)
      setSheet(name)
    }
  }

  // edits: [{ id, ...fields }]. toText(chores): what was done with the ones that were still there.
  // A person who closed the sheet meanwhile can be in the next one, with the same ticks: both stay.
  async function sendEdits(edits, toText, isSheetGone) {
    const { ids } = await send(
      () => apiRequest('/chores', { method: 'PATCH', body: { chores: edits } }),
      isSheetGone,
    )
    const sent = picked.filter((chore) => edits.some(({ id }) => id === chore.id))
    const changed = sent.filter(({ id }) => ids.includes(id))
    if (!isSheetGone.current) {
      flushSync(() => setSheet(null))
      onSaved(picked)
    }
    onChanged(changedText(sent, changed, toText(changed)))
  }

  function closeSheet() {
    setSheet(null)
    loadIfMaybeSaved()
  }

  // With no rooms here, a home with rooms looks like one without, and a save would change the wrong fields.
  function roomsSheet() {
    const action = sheet === 'move' ? 'Move' : 'Points of'
    return (
      <Sheet title={`${action} ${namesOf(picked)}`} onClose={closeSheet}>
        {home.error ? (
          <LoadFailed title="Your rooms did not load." error={home.error} onRetry={home.reload} />
        ) : (
          <p className="mt-4 text-muted">Loading…</p>
        )}
      </Sheet>
    )
  }

  const sheetProps = { chores: picked, onSend: sendEdits, onClose: closeSheet }

  return (
    <>
      <div className="picked-bar picked-bar-tall">
        {hasPicks && (
          <div role="group" aria-label="Picked chores" className="picked-actions">
            <span className="px-1 font-bold whitespace-nowrap">{picked.length} picked</span>
            <div className="picked-buttons">
              <button
                type="button"
                onClick={archive}
                aria-disabled={saving}
                className="button-outline min-h-[44px]"
              >
                Archive
              </button>
              <button
                type="button"
                onClick={() => open('move')}
                aria-disabled={saving}
                className="button-outline min-h-[44px]"
              >
                Move
              </button>
              {showPoints && (
                <button
                  type="button"
                  onClick={() => open('points')}
                  aria-disabled={saving}
                  className="button-outline min-h-[44px]"
                >
                  Points
                </button>
              )}
            </div>
          </div>
        )}
        <ErrorMessage text={error?.text} className="picked-error" />
      </div>
      {sheet && !home.isKnown && roomsSheet()}
      {sheet === 'move' && home.isKnown && (
        <MovePickedSheet categories={categories} {...sheetProps} />
      )}
      {sheet === 'points' && home.isKnown && <PickedPointsSheet {...sheetProps} />}
    </>
  )
}
