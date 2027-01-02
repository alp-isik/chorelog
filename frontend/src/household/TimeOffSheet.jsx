// The sheet "Time off": a calendar that marks new days off or changes old ones, from a day to a
// day, also in the past, and under it the ones that are saved, newest first. No reason is asked.
// "Save" stays in sight at the bottom on every screen, as nothing else says that a pick is not
// saved yet.

import { useRef, useState } from 'react'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import { useAuth } from '../auth/useAuth'
import { useIsGone } from '../browser/useIsGone'
import CancelButton from '../components/CancelButton'
import ConfirmStep from '../components/ConfirmStep'
import { TrashIcon } from '../components/icons'
import Sheet from '../components/Sheet'
import ErrorMessage from '../messages/ErrorMessage'
import LoadFailed from '../messages/LoadFailed'
import { useMessages } from '../messages/messages'
import { useShowsPoints } from '../points/pointsShown'
import { rangeText } from '../stats/chartPeriod'
import { today } from '../time/time'
import DaysCalendar from './DaysCalendar'

const FIRST_SHOWN = 5

// How the two messages start that a save makes untrue.
const NOT_SAVED = 'Your time off is not saved'
const SAVE_FAILED = 'Could not save your time off.'

// daysOff: the loaded /days-off (useFetch).
export default function TimeOffSheet({ daysOff, onClose }) {
  const { user } = useAuth()
  const { showBriefly, showProblem, dropProblem } = useMessages()
  const showsPoints = useShowsPoints()
  const { error, setError, saving, save } = useSave()
  const isGone = useIsGone()
  const todayKey = today(user.group.timeZone)
  // The days that the person tapped: { id, from, to }. No id: new ones. null: no tap yet.
  const [picked, setPicked] = useState(null)
  // Goes up when the calendar must start again, on the month of the picked days.
  const [round, setRound] = useState(0)
  const [deleting, setDeleting] = useState(null)
  const [showsAll, setShowsAll] = useState(false)
  const calendar = useRef(null)

  const mine = (daysOff.data?.daysOff ?? []).filter(({ userId }) => userId === user.id)
  const shown = showsAll ? mine : mine.slice(0, FIRST_SHOWN)
  const isOffToday = mine.some(({ from, to }) => from <= todayKey && to >= todayKey)
  // Today is ready to save, but not when it is off already: the API refuses that.
  const draft = picked ?? (isOffToday ? null : { from: todayKey, to: todayKey })
  const inWords = (days) => rangeText(days, todayKey, 'long')

  function startCalendar(days) {
    setError(null)
    setDeleting(null)
    setPicked(days)
    setRound(round + 1)
  }

  function hasNewPick() {
    const saved = mine.find(({ id }) => id === picked?.id)
    return picked !== null && (picked.from !== saved?.from || picked.to !== saved?.to)
  }

  function handleClose() {
    if (hasNewPick() && !saving) {
      showProblem(`${NOT_SAVED}: ${inWords(picked)}.`)
    }
    onClose()
  }

  // The person can close the sheet while it saves, and open a new one.
  function finish(text) {
    showBriefly(text)
    daysOff.reload()
    if (!isGone.current) {
      onClose()
    }
  }

  async function saveDraft() {
    if (!draft) {
      return
    }
    const { id, from, to } = draft
    const request = () =>
      apiRequest(id ? `/days-off/${id}` : '/days-off', {
        method: id ? 'PATCH' : 'POST',
        body: { from, to },
      })
    if (await save(request, SAVE_FAILED)) {
      dropProblem(NOT_SAVED)
      dropProblem(SAVE_FAILED)
      finish(`Saved time off, ${inWords({ from, to })}.`)
    }
  }

  async function deleteDays() {
    const request = () => apiRequest(`/days-off/${deleting.id}`, { method: 'DELETE' })
    if (await save(request, 'Could not delete your time off.')) {
      finish(`Deleted time off, ${inWords(deleting)}.`)
    }
  }

  function savedDays() {
    if (daysOff.error) {
      return <LoadFailed error={daysOff.error} onRetry={daysOff.reload} />
    }
    if (daysOff.loading) {
      return <p className="mt-3 text-muted">Loading…</p>
    }
    return (
      <>
        <ul aria-label="Your time off" className="mt-3 divide-y-2 divide-ink/15">
          {shown.map((days) => (
            <li key={days.id} className="flex flex-wrap items-center justify-between gap-x-2">
              <button
                type="button"
                aria-label={`Change ${inWords(days)}`}
                aria-pressed={draft?.id === days.id}
                onClick={() => {
                  startCalendar(days)
                  calendar.current.scrollIntoView({ block: 'nearest' })
                }}
                className="min-h-11 min-w-0 flex-1 text-left font-bold break-words underline decoration-2 underline-offset-4 aria-pressed:no-underline"
              >
                {inWords(days)}
              </button>
              <button
                type="button"
                aria-label={`Delete ${inWords(days)}`}
                title="Delete"
                onClick={() => {
                  setError(null)
                  setDeleting(days)
                }}
                className="button-icon button-icon-quiet -mr-[10px] size-[44px]"
              >
                <TrashIcon />
              </button>
              {deleting?.id === days.id && (
                <div className="mb-3 basis-full">
                  <ConfirmStep
                    danger
                    confirmLabel="Delete"
                    onConfirm={deleteDays}
                    onCancel={() => setDeleting(null)}
                  >
                    Delete your time off, {inWords(days)}?
                  </ConfirmStep>
                  <ErrorMessage text={error?.text} className="mt-2" />
                </div>
              )}
            </li>
          ))}
        </ul>
        {mine.length > shown.length && (
          <button type="button" onClick={() => setShowsAll(true)} className="button-text">
            Show all {mine.length}
          </button>
        )}
      </>
    )
  }

  const footer = (
    <>
      {!deleting && <ErrorMessage text={error?.text} className="mb-2" />}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={saveDraft}
          aria-disabled={saving || !draft}
          className="button-primary w-auto grow"
        >
          Save {draft && rangeText(draft, todayKey)}
        </button>
        {draft?.id && <CancelButton onCancel={() => startCalendar(null)} saving={saving} />}
      </div>
    </>
  )

  return (
    <Sheet tall keepsFooter title="Time off" onClose={handleClose} footer={footer}>
      <p className="text-muted">Tap the first day, then the last.</p>
      <div ref={calendar}>
        <DaysCalendar
          key={round}
          days={draft}
          marked={mine.filter(({ id }) => id !== draft?.id)}
          todayKey={todayKey}
          onPick={(days) => setPicked({ id: draft?.id, ...days })}
        />
      </div>
      <p className="mt-2 text-muted">
        {showsPoints && 'Your streak waits. '}Everyone at home sees the days.
      </p>
      {savedDays()}
    </Sheet>
  )
}
