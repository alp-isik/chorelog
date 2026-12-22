// The one sheet for a log with more to say than one tap: "Log" on a chore with a list or
// a needed note, and "⋯" on every other. The first screen has at most 8 tiles, the ones
// used most first. The rest, the ideas and "Your own" are under "More", or right there
// when there are few tiles. On a dinner the tiles are kinds: one with the arrow (Pasta)
// opens its dishes in the same sheet, and nothing moves. Every other name logs with one
// tap. The button at the bottom logs without a closer name. For an admin, the pencil
// turns the same taps into "change it" (NameSheet). ChoreRow sends the log and closes
// the sheet.

import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { isSameLabel, MAX_OPTION_LABEL } from '../admin/choreInput'
import { apiRequest } from '../api'
import { EditSwitch } from '../components/EditMode'
import ErrorMessage from '../components/ErrorMessage'
import { FoldIcon } from '../components/icons'
import Sheet from '../components/Sheet'
import { addSheetStep } from '../components/sheetHistory'
import StatusMessage from '../components/StatusMessage'
import Toast from '../components/Toast'
import { useStatusText } from '../useStatusText'
import { ideasForChore, ideasForKind } from './ideas'
import LogDetails from './LogDetails'
import { checkDetails, detailsBody, pickedDayText, useLogDetails } from './logInput'
import { NameChips, NameTiles } from './NameButtons'
import { countUses, findNames, firstNames, namesUnder, OTHER_KIND } from './nameOrder'
import NameSheet from './NameSheet'
import { activeOptions, earnedLabel, pointsFor } from './points'

const TILE_COUNT = 8
// Ideas fill a kind up to this many chips. The household's own dishes take their place.
const IDEA_COUNT = 4
// These log at once, until an admin moves a dish into them.
const ONE_TAP_KINDS = ['takeaway', 'leftovers']

// "4 pts", "12 pts for 3" or "Just counted".
function worthText(points, quantity) {
  if (points === 0) {
    return 'Just counted'
  }
  return quantity > 1 ? `${points} pts for ${quantity}` : `${points} pts`
}

// What every name of a fixed list is worth, or null when they differ. The points of the
// chore itself count only where a log needs no name.
function samePoints(options) {
  return options.every((option) => option.points === options[0].points) ? options[0].points : null
}

// "Pasta" in a sentence: "pasta". "BBQ" stays.
function inSentence(label) {
  const rest = label.slice(1)
  return rest === rest.toLowerCase() ? label.toLowerCase() : label
}

// canEdit: an admin. error: the API's answer to the last log, from ChoreRow. onLog(body)
// sends the log. onListChanged loads the chores again after a change to the list.
export default function LogSheet({
  task,
  timeZone,
  canEdit,
  sending,
  error,
  onLog,
  onListChanged,
  onClose,
}) {
  const options = activeOptions(task)
  // Counted when the sheet opens: no name changes its place while it is open.
  const [uses] = useState(() => countUses(options))
  const [kindId, setKindId] = useState(null)
  const [details, changeDetails] = useLogDetails()
  // A chore with nothing to pick, or that needs a note, starts with the fields open.
  const [detailsOpen, setDetailsOpen] = useState(
    task.requiresComment || (options.length === 0 && ideasForChore(task.name).length === 0),
  )
  const [moreOpen, setMoreOpen] = useState(false)
  const [ownOpen, setOwnOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [editing, setEditing] = useState(false)
  // The name that the small sheet changes, or null.
  const [changedName, setChangedName] = useState(null)
  const [problem, setProblem] = useState(null)
  const [addError, setAddError] = useState(null)
  const [adding, setAdding] = useState(false)
  const message = useStatusText()
  const heading = useRef(null)
  const nameField = useRef(null)
  const morePart = useRef(null)
  const addButton = useRef(null)
  const editSwitch = useRef(null)
  const id = useId()
  const errorId = `${id}-error`

  const busy = adding || sending
  const dayText = pickedDayText(details, timeZone)
  const hasKinds = options.some((option) => option.kindKey)
  // The open kind, or null on the first screen, also when someone removed it.
  const kind = options.find((option) => option.id === kindId) ?? null
  const names = kind ? namesUnder(kind, options, uses) : firstNames(options, uses)
  const tiles = kind ? [] : names.slice(0, TILE_COUNT)
  const rest = kind ? [] : names.slice(TILE_COUNT)
  // The pencil shows every name, also the ones under "More".
  const showMore = moreOpen || editing
  // Everyone may log without a name, and add one, where the list is not fixed.
  const isFixed = task.hasOptions && !task.membersAddOptions
  const mayAdd = !isFixed || editing
  const isEmpty = names.length === 0 && ideas().length === 0
  // A chore with no names and no ideas: the sheet is for its fields.
  const nothingToPick = isEmpty && !kind

  const searching = ownOpen && typed.trim() !== ''
  const found = searching ? findNames(options, typed) : []
  const isNew = searching && !options.some((option) => isSameLabel(option.label, typed))

  function ideas() {
    if (isFixed) {
      return []
    }
    const isFree = (name) => !options.some((option) => isSameLabel(option.label, name))
    if (!kind) {
      return hasKinds ? [] : ideasForChore(task.name).filter(isFree)
    }
    const room = Math.max(0, IDEA_COUNT - names.length)
    return ideasForKind(kind.kindKey).filter(isFree).slice(0, room)
  }

  // A kind opens, also an empty one, so a dish can be added in it.
  function opens(option) {
    if (options.some((other) => other.parentId === option.id)) {
      return true
    }
    return hasKinds && !option.parentId && !ONE_TAP_KINDS.includes(option.kindKey)
  }

  // Another screen of the same sheet: a kind, or null for the first one.
  function goTo(nextKindId) {
    flushSync(() => {
      setKindId(nextKindId)
      setEditing(false)
      setOwnOpen(false)
      setTyped('')
      setAddError(null)
    })
    const sheet = heading.current.closest('dialog')
    sheet.scrollTop = 0
    sheet.querySelector('.sheet-body').scrollTop = 0
    heading.current.focus({ preventScroll: true })
  }

  // The phone's Back goes from a kind to the first screen. The sheet itself stays.
  const handleBack = useEffectEvent(() => {
    goTo(null)
    return false
  })
  const isInKind = kind !== null
  useEffect(() => {
    if (!isInKind) {
      return
    }
    return addSheetStep(() => handleBack())
  }, [isInKind])

  // Low in the sheet, the button that adds the typed name would be out of view.
  useEffect(() => {
    if (isNew) {
      addButton.current.scrollIntoView({ block: 'nearest' })
    }
  }, [isNew])

  // The names under "More" are low in the sheet: they come into view.
  function toggleMore() {
    flushSync(() => setMoreOpen((open) => !open))
    if (!moreOpen) {
      morePart.current.scrollIntoView({ block: 'nearest' })
    }
  }

  // False when the amount, the note or the day has a problem: it shows,
  // with the fields open.
  function detailsAreFine() {
    const wrong = checkDetails(task, details, timeZone)
    setProblem(wrong)
    if (wrong) {
      setDetailsOpen(true)
      return false
    }
    return true
  }

  // option: the picked name, or null for a log without one.
  function log(option) {
    if (busy || !detailsAreFine()) {
      return
    }
    const body = detailsBody(details, timeZone)
    onLog(option ? { ...body, selectedOptionId: option.id } : body)
  }

  function tapName(option) {
    if (editing) {
      setChangedName(option)
    } else if (opens(option)) {
      goTo(option.id)
    } else {
      log(option)
    }
  }

  // Where a new name goes. In a kind: under it. On the first screen of a dinner the API
  // picks the kind by the words, and in edit mode the name is a new kind.
  function parentOfNew() {
    if (kind) {
      return { parentId: kind.id }
    }
    return hasKinds && editing ? { parentId: null } : {}
  }

  // Adds a name to the list and logs it. In edit mode it only adds it.
  async function addName(label) {
    if (busy || (!editing && !detailsAreFine())) {
      return
    }
    setAddError(null)
    setAdding(true)
    let added = null
    try {
      const data = await apiRequest(`/tasks/${task.id}/options`, {
        method: 'POST',
        body: { label: label.trim(), ...parentOfNew() },
      })
      added = data.option
    } catch (failed) {
      setAddError(failed.message)
    }
    setAdding(false)
    // Also after an error: the name may be saved, and only the answer got
    // lost. Then the next try finds it on the list.
    onListChanged()
    if (!added) {
      return
    }
    if (editing) {
      setTyped('')
      message.showBriefly(`Added ${added.label}.`)
      return
    }
    onLog({ ...detailsBody(details, timeZone), selectedOptionId: added.id })
  }

  // Enter: the typed name when it is on the list, or a new one when nothing is like it.
  // With names that are only like it, the person picks.
  function handleEnter(event) {
    event.preventDefault()
    const same = options.find((option) => isSameLabel(option.label, typed))
    if (same) {
      tapName(same)
    } else if (searching && found.length === 0) {
      addName(typed)
    }
  }

  function openOwn() {
    flushSync(() => setOwnOpen(true))
    nameField.current.focus()
  }

  // The small sheet saved or removed a name. The button of the name may go away with
  // the next list, so the focus goes to "Done", which stays.
  function handleNameChanged(text) {
    flushSync(() => setChangedName(null))
    message.showBriefly(text)
    onListChanged()
    editSwitch.current?.focus({ preventScroll: true })
  }

  // The points show once: over the names on the first screen, else on the blue button. A
  // name has its own only when they are not the usual ones here.
  let usualPoints = isFixed && !hasKinds ? samePoints(options) : task.basePoints
  if (kind) {
    usualPoints = kind.points
  }
  const pick = `Pick one${dayText}.`
  let firstLine = pick
  if (usualPoints !== null) {
    const worth = pointsFor(task, { points: usualPoints }, details.quantity)
    firstLine = `${worthText(worth, details.quantity)}. ${pick}`
  }
  const editLine = 'Tap one to change it.'
  let pickLine = kind ? pick : firstLine
  if (isEmpty) {
    pickLine = ''
  }

  const nameProps = {
    task,
    usualPoints,
    quantity: details.quantity,
    editing,
    busy,
    opens,
    onTap: tapName,
  }

  // The blue button logs the open kind, or a chore with nothing to pick. "Other" says
  // nothing about a dinner, so that log has no name.
  function footerButton() {
    const option = kind && kind.kindKey !== OTHER_KIND ? kind : null
    // A fixed list needs a pick, and a kind is one.
    if (isFixed && !option) {
      return null
    }
    const isMain = kind !== null || nothingToPick
    let words = nothingToPick ? 'Log it' : 'Just log it'
    if (option) {
      words = `Just ${inSentence(option.label)}`
    }
    const earned = isMain ? earnedLabel(pointsFor(task, option, details.quantity)) : null
    return (
      <button
        type="button"
        onClick={() => log(option)}
        aria-disabled={busy}
        inert={editing}
        className={`${isMain ? 'button-primary' : 'button-outline w-full'} min-h-12 inert:opacity-40`}
      >
        {sending ? 'Logging…' : [`${words}${dayText}`, earned].filter(Boolean).join(', ')}
      </button>
    )
  }

  // The chips of what is not on the list yet, and under "Your own" the field, the names
  // it finds and the button that adds.
  const newChips = mayAdd && (
    <>
      {ideas().map((name) => (
        <li key={name}>
          <button
            type="button"
            onClick={() => addName(name)}
            aria-disabled={busy}
            className="name-new"
          >
            {name}
          </button>
        </li>
      ))}
      <li>
        <button type="button" onClick={openOwn} aria-expanded={ownOpen} className="name-new">
          {hasKinds && editing && !kind ? 'New kind' : 'Your own'}
        </button>
      </li>
    </>
  )
  const ownPart = mayAdd && ownOpen && (
    <>
      <form onSubmit={handleEnter} className="mt-3">
        <input
          ref={nameField}
          type="search"
          autoComplete="off"
          enterKeyHint="done"
          maxLength={MAX_OPTION_LABEL}
          aria-label="What was it?"
          placeholder="What was it?"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          className="field-input"
        />
      </form>
      <StatusMessage
        text={searching ? `${found.length || 'None'} found.` : null}
        className="sr-only"
      />
      {found.length > 0 && <NameChips options={found} {...nameProps} className="mt-3" />}
      {isNew && (
        <button
          ref={addButton}
          type="button"
          onClick={() => addName(typed)}
          aria-disabled={busy}
          className="name-new mt-3 mb-1 w-full scroll-mb-2 py-2.5 text-left"
        >
          Add “{typed.trim()}”{editing ? '' : ' and log it'}
        </button>
      )}
    </>
  )

  return (
    <Sheet
      tall
      title={kind ? kind.label : task.name}
      titleRef={heading}
      onBack={kind ? () => goTo(null) : undefined}
      onClose={onClose}
      tools={
        canEdit &&
        names.length > 0 && (
          <EditSwitch
            ref={editSwitch}
            editing={editing}
            onToggle={() => setEditing((on) => !on)}
            small
          />
        )
      }
      line={
        !nothingToPick && (
          <SteadyLine
            shown={editing ? editLine : pickLine}
            others={[firstLine, editLine]}
            bold={dayText !== '' && !editing}
          />
        )
      }
      footer={footerButton()}
      toast={<Toast text={message.text} />}
    >
      <div inert={editing} className="inert:opacity-40">
        <Fold
          open={detailsOpen}
          onToggle={() => setDetailsOpen((open) => !open)}
          controls={`${id}-details`}
        >
          How many, when, note
        </Fold>
        <div id={`${id}-details`} hidden={!detailsOpen} className="card mb-3">
          <LogDetails
            task={task}
            timeZone={timeZone}
            details={details}
            onChange={changeDetails}
            errorField={problem?.field}
            errorId={errorId}
          />
        </div>
      </div>
      <div className="relative">
        <ErrorMessage id={errorId} text={problem?.text ?? addError ?? error} className="mb-3" />
      </div>

      {tiles.length > 0 && <NameTiles options={tiles} {...nameProps} />}
      {!kind && rest.length === 0 && mayAdd && (
        <section className={tiles.length > 0 ? 'mt-5' : 'mt-1'}>
          <h3 className="font-bold">{tiles.length > 0 ? 'Something else?' : 'What was it?'}</h3>
          <ul className="mt-2 flex flex-wrap gap-x-2 gap-y-1.5">{newChips}</ul>
          {ownPart}
        </section>
      )}
      {rest.length > 0 && (
        <>
          <Fold open={showMore} onToggle={toggleMore} controls={`${id}-more`}>
            More
          </Fold>
          <div ref={morePart} id={`${id}-more`} hidden={!showMore} className="pb-1">
            <NameTiles options={rest} {...nameProps} />
            <ul className="mt-3 flex flex-wrap gap-x-2 gap-y-1.5">{newChips}</ul>
            {ownPart}
          </div>
        </>
      )}
      {kind && (
        <>
          <NameChips options={names} {...nameProps} className="mt-1">
            {newChips}
          </NameChips>
          {ownPart}
        </>
      )}

      {changedName && (
        <NameSheet
          task={task}
          option={changedName}
          onDone={handleNameChanged}
          onListChanged={onListChanged}
          onClose={() => setChangedName(null)}
        />
      )}
    </Sheet>
  )
}

// The line under the title. It has the room of the longest text it can show, so with
// large text, where some take two lines, what is under it stays in its place.
function SteadyLine({ shown, others, bold }) {
  return (
    <div className={`grid min-h-6 ${bold ? 'font-bold' : 'text-muted'}`}>
      <p className="[grid-area:1/1]">{shown}</p>
      {others.map((text) => (
        <span key={text} aria-hidden="true" className="invisible [grid-area:1/1]">
          {text}
        </span>
      ))}
    </div>
  )
}

function Fold({ open, onToggle, controls, children }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls={controls}
      className="mb-1 flex min-h-12 w-full items-center justify-between gap-3 rounded-lg text-left font-bold focus-visible:outline-3 focus-visible:outline-marker"
    >
      {children}
      <FoldIcon open={open} />
    </button>
  )
}
