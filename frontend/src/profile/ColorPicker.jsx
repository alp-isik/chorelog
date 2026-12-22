// "Your color": the 8 colors, on the profile page. A tap shows the pick at
// once and saves it. When the save fails, your old color is back, with the reason
// under the dots. A color that someone else has shows their mark, as in the logs,
// and can't be picked.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api/request'
import { useAuth } from '../auth/useAuth'
import { TickIcon } from '../components/icons'
import ErrorMessage from '../messages/ErrorMessage'
import LoadFailed from '../messages/LoadFailed'
import { useMessages, useTellIfGone } from '../messages/messages'
import { PERSON_COLORS } from '../people/markOf'
import PersonMark from '../people/PersonMark'

// The arrow keys pick each color on the way. This waits for the last one.
const ARROW_WAIT_MS = 500

// household: the loaded /group (useFetch), with the colors of the others.
export default function ColorPicker({ household }) {
  const { user, refreshUser } = useAuth()
  // Shows before it is saved. null: your saved color shows.
  const [picked, setPicked] = useState(null)
  const [error, setError] = useState(null)
  const lastPick = useRef(null)
  const saving = useRef(false)
  const arrowWait = useRef(null)
  const fieldset = useRef(null)
  const { showBriefly } = useMessages()
  const tellIfGone = useTellIfGone()

  if (household.error) {
    return (
      <LoadFailed
        title="The colors did not load."
        error={household.error}
        onRetry={household.reload}
      />
    )
  }

  // The 8 dots show while the household loads, so the page does not jump.
  const members = household.data?.group.members ?? []
  const others = members.filter((member) => member.id !== user.id)
  const shown = picked ?? user.color

  function handlePick(event) {
    lastPick.current = event.target.value
    setPicked(event.target.value)
    setError(null)
    clearTimeout(arrowWait.current)
    // detail is 0 for a pick with the keyboard.
    if (event.nativeEvent.detail === 0) {
      arrowWait.current = setTimeout(saveLastPick, ARROW_WAIT_MS)
      return
    }
    saveLastPick()
  }

  // One save at a time. A pick during a save goes after it, also when the person
  // left the page.
  async function saveLastPick() {
    if (saving.current) {
      return
    }
    saving.current = true
    let color
    let problem
    do {
      clearTimeout(arrowWait.current)
      color = lastPick.current
      problem = await trySave(color)
    } while (color !== lastPick.current)
    saving.current = false

    flushSync(() => setPicked(null))
    if (!problem) {
      showBriefly(`Saved your color: ${color}.`)
      return
    }
    // Someone may have the failed color now, and a taken one can't hold the focus.
    if (fieldset.current?.contains(document.activeElement)) {
      fieldset.current.querySelector(':checked').focus()
    }
    setError(problem.message)
    tellIfGone('Could not save your color.', problem)
    household.reload()
    refreshUser()
  }

  // The error, or null when it is saved.
  async function trySave(color) {
    try {
      await apiRequest('/group/my-color', { method: 'PATCH', body: { color } })
      await refreshUser()
      return null
    } catch (saveError) {
      return saveError
    }
  }

  return (
    <div className="mt-3">
      {/* min-w-0: a fieldset is else as wide as its longest word. */}
      <fieldset ref={fieldset} disabled={household.loading} className="@container -mx-1 min-w-0">
        <legend className="ml-1 font-bold">Your color</legend>
        <p className="ml-1 text-muted">Everyone sees it. A letter means it is taken.</p>
        {/* 20rem: room for 8 tap areas of 40 by 48 px. Else 2 rows of 4, and 2 in a
            row with large text. */}
        <div className="mt-1 grid grid-cols-2 @min-[12rem]:grid-cols-4 @min-[20rem]:grid-cols-8">
          {PERSON_COLORS.map(({ key, fill, text }) => {
            const isYours = key === shown
            const owner = isYours ? undefined : others.find((member) => member.color === key)
            const name = `${key[0].toUpperCase()}${key.slice(1)}`
            const title = owner ? `${name}, taken by ${owner.username}` : name
            return (
              <label
                key={key}
                title={title}
                className={`relative grid h-12 place-items-center rounded-lg has-focus-visible:outline-3 has-focus-visible:outline-marker ${owner ? '' : 'cursor-pointer'}`}
              >
                <input
                  type="radio"
                  name="color"
                  value={key}
                  aria-label={title}
                  checked={isYours}
                  disabled={owner !== undefined}
                  onChange={handlePick}
                  className="sr-only"
                />
                {owner ? (
                  <PersonMark person={owner} members={members} />
                ) : (
                  <span
                    className={`grid aspect-square w-[min(2.25rem,82%)] place-items-center rounded-full border-2 border-ink ${fill} ${text} ${isYours ? 'ring-2 ring-ink ring-offset-2 ring-offset-paper' : ''}`}
                  >
                    {isYours && <TickIcon />}
                  </span>
                )}
              </label>
            )
          })}
        </div>
      </fieldset>
      <ErrorMessage text={error} className="mt-2" />
    </div>
  )
}
