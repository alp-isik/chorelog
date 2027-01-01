// "Which day was it?" under your own log in edit mode: the same days as in the log sheet, with Save,
// Remove and Cancel. Only the day can change. For anything else: remove the log and log it again, and
// the form says so.
//
// Like ConfirmStep, it moves the focus to its question and scrolls into view, and the part that
// shows it moves the focus on.

import { useEffect, useRef, useState } from 'react'
import { useActionError } from '../api/useActionError'
import CancelButton from '../components/CancelButton'
import Form from '../components/Form'
import DayPick from '../logsheet/DayPick'
import { checkDay, detailsOfLog } from '../logsheet/logInput'
import { dayKey, today } from '../time/time'

// saving: the API works on it, and the buttons ignore taps. onSave gets the new day, like
// "2026-12-29". canLogAgain: after Remove, its place offers "Log it again". onCancel also runs for a Save that changes nothing.
export default function DayForm({
  log,
  timeZone,
  saving,
  canLogAgain,
  onSave,
  onRemove,
  onCancel,
}) {
  const box = useRef(null)
  const question = useRef(null)
  const [picked, setPicked] = useState(() => detailsOfLog(log, timeZone))
  const [error, setError] = useActionError()
  const todayKey = today(timeZone)
  const day = picked.when === 'today' ? todayKey : picked.day
  const isSameDay = day === dayKey(new Date(log.completedAt), timeZone)

  useEffect(() => {
    question.current.focus({ preventScroll: true })
  }, [])

  // Also when the date field opens: the buttons go down, maybe behind the tab bar.
  useEffect(() => {
    box.current.scrollIntoView({ block: 'nearest' })
  }, [picked.when])

  function pick(change) {
    setPicked((shown) => ({ ...shown, ...change }))
  }

  function handleSave() {
    if (saving) {
      return undefined
    }
    return isSameDay ? onCancel() : onSave(day)
  }

  return (
    <div ref={box} className="mt-3 rounded-lg border-2 border-ink bg-paper p-[16px]">
      <Form
        check={() => (isSameDay ? null : checkDay(picked, timeZone))}
        error={error}
        setError={setError}
        onSubmit={handleSave}
      >
        <DayPick
          legend="Which day was it?"
          legendRef={question}
          picked={picked}
          onPick={pick}
          error={error}
          timeZone={timeZone}
        />
        {canLogAgain && (
          <p className="mt-3 text-muted">
            Something else wrong? Remove it, then tap “Log it again” and change it.
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="submit"
            aria-disabled={saving}
            className="button-outline border-marker bg-marker text-on-marker"
          >
            Save
          </button>
          <button
            type="button"
            onClick={saving ? undefined : onRemove}
            aria-disabled={saving}
            className="button-danger"
          >
            Remove
          </button>
          <CancelButton onCancel={onCancel} saving={saving} />
        </div>
      </Form>
    </div>
  )
}
