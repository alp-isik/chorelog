// "Tonight's dinner", the note on Chores of a wide window: the kinds of dinner that this home makes
// most. A click logs that kind for today, like a tap on it in the log sheet. On a fixed list a kind only
// opens its dishes there, so here it opens the sheet. Your log of today then
// stands under them, with Undo, and another kind corrects it, on a fixed list with the dish that you
// pick in the sheet. A click on the kind that you logged asks for its dish the same way: this note
// never makes a second log.
// "Something else" opens the log sheet, for a dish, another day or a second dinner.

import { useRef, useState } from 'react'
import PageArt from '../art/PageArt'
import { activeOptions, pointsOfListedLog } from '../chores/chorePoints'
import RowMessages from '../chores/RowMessages'
import RowSheet from '../chores/RowSheet'
import { useChoreRow } from '../chores/useChoreRow'
import { MoreIcon } from '../components/icons'
import LoggedToday, { OthersToday } from '../logsheet/LoggedToday'
import { countUses, firstNames, opensNames } from '../logsheet/nameOrder'
import { useToday } from '../time/useToday'
import './dinner-note.css'
import { useSavedLog } from './useSavedLog'

const SHOWN_KINDS = 6

function doNothing() {}

// "Yesterday: Pizza, Elias". Two dinners: "Yesterday: Pizza, Elias and Soup, you".
function yesterdayText(logs, user) {
  if (logs === null) {
    return ''
  }
  if (logs.length === 0) {
    return 'No dinner logged yesterday.'
  }
  const dinners = logs.slice(0, 2).map((log) => {
    const name = log.user.id === user.id ? 'you' : log.user.username
    return log.option ? `${log.option.label}, ${name}` : `made by ${name}`
  })
  return `Yesterday: ${dinners.join(' and ')}`
}

// task: the chore of dinner. yesterday: from useDinner. The rest: see ChoreList.
export default function DinnerNote({
  task,
  yesterday,
  user,
  onLogged,
  onListChanged,
  onFocusLost,
}) {
  const { timeZone } = user.group
  const todayKey = useToday(timeZone)
  const isChanging = useRef(false)
  const [changing, setChanging] = useState(false)
  // The kind that was clicked for your log, while the sheet asks for its dish. Else null.
  const [askedKind, setAskedKind] = useState(null)
  const saved = useSavedLog(task)
  const row = useChoreRow({
    task,
    name: task.name,
    hereRooms: null,
    isInAll: false,
    user,
    todayKey,
    onLogged: handleLogged,
    onListChanged,
    onFocusLost,
    onSheetOpen: doNothing,
  })
  const { isOfToday, myLogs, refs, check, sheet, rowLog } = row
  const { notLogged } = rowLog
  const options = activeOptions(task)
  // The kinds of the first moment: a click must not move them under the mouse.
  const [kindIds] = useState(() =>
    firstNames(options, countUses(options))
      .slice(0, SHOWN_KINDS)
      .map(({ id }) => id),
  )
  const kinds = kindIds.map((id) => options.find((option) => option.id === id)).filter(Boolean)
  const log = saved.isKnown ? saved.log : (myLogs[0] ?? null)
  const loggedKind = log && kindOf(log)
  const others = (task.othersToday ?? []).filter(isOfToday)
  const waitingName = options.find(({ id }) => id === notLogged?.body.selectedOptionId)?.label

  // The kind of a log, also when it is a dish: "Carbonara" is pasta.
  function kindOf({ option }) {
    const picked = task.options.find(({ label }) => label === option?.label)
    return picked?.parentId ?? picked?.id ?? null
  }

  function handleLogged(answer) {
    if (isOfToday(answer.completion)) {
      saved.keep(answer.completion)
    }
    onLogged({ ...answer, isNewKind: isChanging.current })
  }

  // A log that waits for another day stays that one: the sheet says what it is.
  const waitsForOtherDay = Boolean(notLogged?.asLog.completedAt)

  // The sheet also asks what a click can't say: a note that the chore needs, which kitchen, or the
  // dish of a fixed list. A log that is there has its note and its kitchen.
  function mustAsk(kind) {
    const needsDish = !task.membersAddOptions && opensNames(kind, options)
    return waitsForOtherDay || needsDish || (!log && (task.requiresComment || check.asksRoom))
  }

  function openSheet(kindToAsk = null) {
    setAskedKind(kindToAsk)
    sheet.open({ withFields: false })
  }

  async function changeName(option) {
    if (option.label === log.option?.label) {
      return { completion: log }
    }
    isChanging.current = true
    setChanging(true)
    const answer = await rowLog.changeLog(log, { selectedOptionId: option.id })
    isChanging.current = false
    setChanging(false)
    return answer
  }

  async function handleKind(kind, { detail }) {
    if (rowLog.busy || isChanging.current) {
      return
    }
    const isLogged = kind.id === loggedKind
    const hasDishes = options.some(({ parentId }) => parentId === kind.id)
    // detail: 2 for the second click of a double click, which only logs.
    if (isLogged && (!hasDishes || detail > 1)) {
      return
    }
    if (isLogged || mustAsk(kind)) {
      openSheet(log && !waitsForOtherDay ? kind : null)
    } else if (log) {
      await changeName(kind)
    } else {
      await rowLog.logNow({ selectedOptionId: kind.id }, { staysOpen: true })
    }
  }

  async function handleUndo() {
    const pointsEarned = log.pointsEarned ?? pointsOfListedLog(task, log)
    if (await rowLog.undo({ ...log, task, pointsEarned })) {
      saved.keep(null)
      rowLog.focusCheck()
    }
  }

  return (
    <section
      ref={refs.row}
      aria-labelledby="dinner-note"
      className="points-note note-tall note-colors dinner-note"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="dinner-note" className="dinner-name">
          Tonight&apos;s dinner
        </h2>
        <span className="dinner-art">
          <PageArt name="categories/cooking" />
        </span>
      </div>
      <p className="mt-1 min-h-lh text-base/snug break-words text-muted">
        {yesterdayText(yesterday, user)}
      </p>
      <ul className="dinner-kinds">
        {kinds.map((kind, index) => (
          <li key={kind.id}>
            <button
              ref={index === 0 ? refs.check : undefined}
              type="button"
              onClick={(event) => handleKind(kind, event)}
              aria-pressed={kind.id === loggedKind}
              aria-disabled={rowLog.busy}
              className="name-chip dinner-kind"
            >
              <span className="min-w-0 break-words">{kind.label}</span>
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => openSheet()}
        aria-haspopup="dialog"
        className="button-text mt-1"
      >
        <MoreIcon />
        Something else
      </button>
      <RowMessages
        ref={refs.messages}
        choreName={row.choreName}
        waitingText={row.waitingText}
        rowLog={rowLog}
        sheetOpen={sheet.isOpen}
      />
      <div>
        <OthersToday logs={others} task={task} timeZone={timeZone} />
        {(log || rowLog.sending) && (
          <LoggedToday
            log={log}
            savingName={waitingName ?? 'dinner'}
            task={task}
            timeZone={timeZone}
            busy={rowLog.busy}
            undoing={rowLog.undoing}
            onUndo={() => log && handleUndo()}
          />
        )}
      </div>
      <RowSheet
        sheet={sheet}
        rowLog={rowLog}
        myLogs={myLogs}
        isOfToday={isOfToday}
        task={task}
        hereRooms={null}
        user={user}
        correction={askedKind && log && { log, kind: askedKind, changing, onPick: changeName }}
        onListChanged={onListChanged}
      />
    </section>
  )
}
