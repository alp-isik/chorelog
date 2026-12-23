// The one sheet for a log with more to say than one tap: the check of a chore with a list or
// a needed note, and "⋯" on every other. The first screen has at most 8 tiles, the ones
// used most first. The rest, the ideas and "Your own" are under "More", or right there
// when there are few tiles. On a dinner the tiles are kinds: one with the arrow (Pasta)
// opens its dishes in the same sheet, and nothing moves. Every other name logs with one
// tap. The button at the bottom logs without a closer name. For an admin, the pencil
// turns the same taps into "change it" (NameSheet). ChoreRow sends the log and closes
// the sheet. For "Log it again" (LogAgainRow) it opens with the values of the removed log.

import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api/request'
import { actionError, useActionError } from '../api/useActionError'
import { activeOptions } from '../chores/chorePoints'
import { isSameLabel } from '../chores/optionNames'
import { EditSwitch } from '../components/EditMode'
import { focusWrongField } from '../components/focusWrongField'
import Sheet from '../components/Sheet'
import { addSheetStep } from '../components/sheetHistory'
import ErrorMessage from '../messages/ErrorMessage'
import Toast from '../messages/Toast'
import { useStatusText } from '../messages/useStatusText'
import Fold from './Fold'
import { ideasForChore, ideasForKind } from './ideas'
import LogDetails from './LogDetails'
import LoggedToday from './LoggedToday'
import { checkDetails, detailsBody, detailsOfLog, pickedDayText, useLogDetails } from './logInput'
import { NameChips, NameTiles } from './NameButtons'
import { countUses, firstNames, namesUnder, OTHER_KIND } from './nameOrder'
import NameSheet from './NameSheet'
import OwnName from './OwnName'
import { buttonText, DETAILS_NAME, detailsText, pickText } from './sheetWords'
import SteadyLine from './SteadyLine'

const TILE_COUNT = 8
// Ideas fill a kind up to this many chips. The household's own dishes take their place.
const IDEA_COUNT = 4
// These log at once, until an admin moves a dish into them.
const ONE_TAP_KINDS = ['takeaway', 'leftovers']

// What every name of a fixed list is worth, or null when they differ. The points of the
// chore itself count only where a log needs no name.
function samePoints(options) {
  return options.every((option) => option.points === options[0].points) ? options[0].points : null
}

// canEdit: an admin. error: the API's answer to the last log, from ChoreRow. onLog(body)
// sends the log. onListChanged loads the chores again after a change to the list. myLog: your
// own last log of today, or null. onUndo takes it back. start: the log to log again (a
// removed one, or one that is not logged yet), or nothing.
export default function LogSheet({
  task,
  timeZone,
  canEdit,
  sending,
  error,
  onLog,
  myLog,
  undoing,
  onUndo,
  onListChanged,
  onClose,
  start,
}) {
  const options = activeOptions(task)
  const hasKinds = options.some((option) => option.kindKey)
  // Counted when the sheet opens: no name changes its place while it is open.
  const [uses] = useState(() => countUses(options))
  // The name of the log to log again, on the button at the bottom until another screen opens.
  const [pickedId, setPickedId] = useState(start?.option?.id ?? null)
  const [kindId, setKindId] = useState(() => {
    const startName = options.find((option) => option.id === pickedId)
    return startName && opens(startName) ? startName.id : (startName?.parentId ?? null)
  })
  const [details, changeDetails] = useLogDetails(start && detailsOfLog(start, timeZone))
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
  const [addError, setAddError] = useActionError()
  const [adding, setAdding] = useState(false)
  const message = useStatusText()
  const heading = useRef(null)
  const nameField = useRef(null)
  const detailsPart = useRef(null)
  const namesPart = useRef(null)
  const morePart = useRef(null)
  const editSwitch = useRef(null)
  const id = useId()

  const busy = adding || sending || undoing
  const dayText = pickedDayText(details, timeZone)
  // The open kind, or null on the first screen, also when someone removed it.
  const kind = options.find((option) => option.id === kindId) ?? null
  const picked = options.find((option) => option.id === pickedId && option !== kind) ?? null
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
  // "What was it?" says nothing on a chore like Vacuum. With the pencil it is there, so an
  // admin can give any chore a list. On a list that is still empty, everyone adds the first name.
  const asksForName = !nothingToPick || task.hasOptions || editing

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

  // Another screen of the same sheet: a kind, or null for the first one. The open fields would
  // push its names out of view: they close to a line that says what they hold, unless
  // something in them is still missing.
  function goTo(nextKindId) {
    flushSync(() => {
      setKindId(nextKindId)
      setPickedId(null)
      setDetailsOpen((open) => open && checkDetails(task, details, timeZone) !== null)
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

  // The names under "More" are low in the sheet: they come into view.
  function toggleMore() {
    flushSync(() => setMoreOpen((open) => !open))
    if (!moreOpen) {
      morePart.current.scrollIntoView({ block: 'nearest' })
    }
  }

  // False when the amount, the note or the day has a problem: it shows,
  // with the fields open and the focus in the wrong one.
  function detailsAreFine() {
    const wrong = checkDetails(task, details, timeZone)
    if (!wrong) {
      setProblem(null)
      return true
    }
    flushSync(() => {
      setProblem(wrong)
      setDetailsOpen(true)
    })
    focusWrongField(detailsPart.current)
    return false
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

  // Adds a name to the list and logs it. In edit mode it only adds it. On a fixed list it has
  // no points yet, so its small sheet opens.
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
      setAddError(actionError(failed))
    }
    setAdding(false)
    // Also after an error: the name may be saved, and only the answer got
    // lost. Then the next try finds it on the list.
    onListChanged()
    if (!added) {
      return
    }
    if (editing) {
      flushSync(() => setTyped(''))
      // The button that adds the typed name went away.
      if (document.activeElement === document.body) {
        nameField.current?.focus()
      }
      message.showBriefly(`Added ${added.label}.`)
      if (isFixed) {
        setChangedName(added)
      }
      return
    }
    onLog({ ...detailsBody(details, timeZone), selectedOptionId: added.id })
  }

  // The fields push the names down, on a small phone out of view. After the pick of another
  // day they come back, so a tap on one is still the next step. The words at a wrong field go
  // when the person changes it.
  function handleDetails(changes) {
    flushSync(() => {
      changeDetails(changes)
      if (problem && problem.field in changes) {
        setProblem(null)
      }
    })
    if (changes.day && !nothingToPick) {
      namesPart.current.scrollIntoView({ block: 'nearest' })
    }
  }

  function openOwn() {
    flushSync(() => setOwnOpen(true))
    nameField.current.focus()
  }

  // The small sheet saved or removed a name. The button of the name may go away with
  // the next list, so the focus goes to the crossed-out pencil, which stays.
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
  const firstLine = pickText(task, usualPoints, details.quantity, dayText)
  const editLine = 'Tap one to change it.'
  let pickLine = kind || picked ? pickText(task, null, details.quantity, dayText) : firstLine
  if (isEmpty) {
    pickLine = ''
  }

  const nameProps = {
    task,
    timeZone,
    usualPoints,
    quantity: details.quantity,
    editing,
    busy,
    opens,
    onTap: tapName,
  }

  // A typed name that is not on the list: only the button by the field logs it. The one at
  // the bottom would lose the name.
  const isNewTyped =
    ownOpen && typed.trim() !== '' && !options.some((option) => isSameLabel(option.label, typed))

  // The button at the bottom logs the open kind, or no name. "Other" says nothing about a
  // dinner, so that log has no name.
  const buttonOption = picked ?? (kind && kind.kindKey !== OTHER_KIND ? kind : null)
  // A fixed list needs a pick, and a kind is one.
  const hasButton = !(isNewTyped && !editing) && !(isFixed && !buttonOption)
  // It is blue in a kind, for the name of a removed log, and on a chore with nothing to pick.
  const isMainButton = kind !== null || picked !== null || nothingToPick

  // Enter in the note does what the blue button does. Where a pick is still the next step, it
  // goes to the names, and the keyboard of the phone closes.
  function handleNoteEnter() {
    if (hasButton && isMainButton) {
      log(buttonOption)
      return
    }
    namesPart.current.querySelector('button')?.focus()
  }

  function footerButton() {
    if (!hasButton) {
      return null
    }
    const words = buttonText(task, buttonOption, {
      isPicked: picked !== null,
      onlyWay: nothingToPick,
      showPoints: isMainButton,
      quantity: details.quantity,
      dayText,
    })
    return (
      <button
        type="button"
        onClick={() => log(buttonOption)}
        aria-disabled={busy}
        inert={editing}
        className={`${isMainButton ? 'button-primary' : 'button-outline w-full'} min-h-12 inert:opacity-40`}
      >
        {sending ? 'Logging…' : words}
      </button>
    )
  }

  // The chips of what is not on the list yet.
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
    <OwnName
      fieldRef={nameField}
      options={options}
      typed={typed}
      onType={setTyped}
      nameProps={nameProps}
      onAdd={addName}
    />
  )

  return (
    <Sheet
      tall
      title={kind ? kind.label : task.name}
      titleRef={heading}
      onBack={kind ? () => goTo(null) : undefined}
      onClose={onClose}
      tools={
        canEdit && (
          <EditSwitch ref={editSwitch} editing={editing} onToggle={() => setEditing((on) => !on)} />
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
        {myLog && (
          <LoggedToday
            log={myLog}
            choreName={task.name}
            timeZone={timeZone}
            busy={busy}
            undoing={undoing}
            onUndo={onUndo}
          />
        )}
        <Fold
          open={detailsOpen}
          onToggle={() => setDetailsOpen((open) => !open)}
          controls={`${id}-details`}
        >
          {detailsOpen ? DETAILS_NAME : detailsText(details, dayText)}
        </Fold>
        <div ref={detailsPart} id={`${id}-details`} hidden={!detailsOpen} className="card mb-3">
          <LogDetails
            task={task}
            timeZone={timeZone}
            details={details}
            onChange={handleDetails}
            onNoteEnter={handleNoteEnter}
            problem={problem}
          />
        </div>
      </div>
      <div className="relative">
        <ErrorMessage text={addError?.text ?? error} className="mb-3" />
      </div>

      <div ref={namesPart} className="scroll-my-3">
        {tiles.length > 0 && <NameTiles options={tiles} {...nameProps} />}
        {!kind && rest.length === 0 && mayAdd && asksForName && (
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
      </div>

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
