// The home page in a household: a row of tools (ListTools), the points (in the period that this
// person picked last on this phone, here or on Points), a row of choices that says which chores
// show, and the chores to log, with your usual ones on top.
//
// Admins also set up the chores here: the pencil ("Edit list") turns on edit mode
// (ChoreEditor), and crossed out it turns it off. The address /admin opens edit mode
// too (location state from App.jsx). "Add a chore" at the end of the list needs no edit mode:
// a new person looks there first.
//
// After a log the search field is empty again, and the found chores stay, so Undo stays
// in view.

import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useLocation, useNavigate } from 'react-router'
import AddChore from '../admin/AddChore'
import ChoreEditor from '../admin/ChoreEditor'
import { useFetch } from '../api/useFetch'
import PageArt from '../art/PageArt'
import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import { useKeptScroll, useKeptState } from '../browser/keptPlace'
import { keepOnPhone, readFromPhone } from '../browser/phoneMemory'
import { useOpenTabTap } from '../browser/useOpenTabTap'
import { usePageTitle } from '../browser/usePageTitle'
import ChoreList from '../chores/ChoreList'
import { choreViews, EDIT_VIEWS } from '../chores/choreViews'
import ListTools from '../chores/ListTools'
import { NoChoreMatches, NoChoresYet } from '../chores/NoChores'
import { useLogEnd } from '../chores/notLogged'
import { matchesSearch } from '../chores/search'
import { useUsualChores } from '../chores/useUsualChores'
import ChoiceRow from '../components/ChoiceRow'
import { FoldIcon } from '../components/icons'
import Reloading from '../components/Reloading'
import AppHeader from '../layout/AppHeader'
import { loggedText, removedText } from '../logbook/logMessages'
import LoadFailed from '../messages/LoadFailed'
import { useMessages } from '../messages/messages'
import PointsBar from '../points/PointsBar'
import { FIRST_POINTS_PERIOD, NOTE_PERIODS, POINTS_PERIOD } from '../points/pointsPeriod'
import { useFirstLogTip } from '../points/useFirstLogTip'
import { useMonthWinner } from '../points/useMonthWinner'

// The category that shows, as text for the add form, or '' for none.
function pickedCategoryId(tasks, view) {
  return tasks.some((task) => task.category?.id === view) ? String(view) : ''
}

export default function ChoresPage() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const heading = usePageTitle('Chores')
  const canEdit = isAdmin(user)
  const tasks = useFetch('/tasks')
  const [pointsPeriod, setPointsPeriod] = useState(() => {
    const remembered = readFromPhone(POINTS_PERIOD, user.id)
    return Object.hasOwn(NOTE_PERIODS, remembered) ? remembered : FIRST_POINTS_PERIOD
  })
  const points = useFetch(`/group/points?period=${pointsPeriod}`)
  const usual = useUsualChores(tasks.data?.tasks, user.id)
  const tip = useFirstLogTip(points, usual, user.id)
  const winner = useMonthWinner(user, points.data?.members.length)
  const { showBriefly } = useMessages()
  // found: the search before the last log. Its chores stay until the person
  // types again or taps "Show all chores".
  const [search, setSearch] = useKeptState('search', { text: '', found: '' })
  const [searchOpen, setSearchOpen] = useKeptState('searchOpen', false)
  // Which chores show: 'all', 'stale' or the id of a category.
  const [view, setView] = useKeptState('view', 'all')
  const [editOn, setEditOn] = useState(location.state?.editing === true)
  // Read with the role, so a person who loses the admin role leaves edit mode.
  const editing = editOn && canEdit
  // The same in edit mode: an id of EDIT_VIEWS.
  const [editView, setEditView] = useState('all')
  // The sheet that edit mode opens at the start (see ChoreSheet), or null.
  const [startSheet, setStartSheet] = useState(null)
  // The chore that was added at the end of the list just now, until its row shows.
  const [newTaskId, setNewTaskId] = useState(null)
  const editSwitch = useRef(null)
  const searchField = useRef(null)
  // The list waits for "Your usual" and the points bar above it, so no row
  // moves under a finger after it shows.
  const noteLoading = points.loading || usual.loading || tip.loading || winner.loading
  const loading = tasks.loading || noteLoading
  // A search looks in all chores, but in edit mode in the ones that show.
  const shownView = searchOpen ? 'all' : view
  useKeptScroll(!loading)
  useOpenTabTap(reloadList)
  useLogEnd(user.id, reloadList)

  // The address /admin opens edit mode once: the browser would keep the state, and
  // open it again after Back or a reload.
  const openedByAddress = location.state?.editing === true
  useEffect(() => {
    if (openedByAddress) {
      navigate('/', { replace: true })
    }
  }, [openedByAddress, navigate])

  function pickPointsPeriod(value) {
    setPointsPeriod(value)
    keepOnPhone(POINTS_PERIOD, user.id, value)
  }

  // The points, who won last month (a log can be for an older day), and who did it last today
  // in the row.
  function reloadList() {
    points.reload()
    winner.reload()
    tasks.reload()
  }

  function handleLogged(answer) {
    showBriefly(loggedText(answer, user))
    tip.handleLogged()
    // Only the search of this log: the person may have typed the next one.
    if (search.text.trim() !== '') {
      setSearch((current) =>
        current.text === search.text ? { text: '', found: search.text } : current,
      )
    }
  }

  function handleUndone(completion) {
    showBriefly(removedText(completion))
    reloadList()
  }

  // text: what was done in edit mode, when it needs a message.
  function handleEdited(text) {
    if (text) {
      showBriefly(text)
    }
    tasks.reload()
  }

  // The new chore stands in its category, which can be far up the list: its row comes into
  // view (ChoreRow), also when only another category showed.
  function handleAdded(task) {
    handleEdited(`Added ${task.name}.`)
    setNewTaskId(task.id)
    if ((task.category?.id ?? 'none') !== view) {
      setView('all')
    }
  }

  // The search now shows the new chore, with its Log button. After a slow
  // save, a person who searches for something else is left alone.
  function handleMissingAdded(task) {
    handleEdited(`Added ${task.name}.`)
    setSearch((current) =>
      current.text === search.text ? { text: task.name, found: '' } : current,
    )
    if (document.activeElement !== searchField.current) {
      heading.current?.focus({ preventScroll: true })
    }
  }

  // Opens the field with the focus in it, or closes it and clears the search.
  // The button stays in its spot, with the cross while the field is open.
  function toggleSearch() {
    if (searchOpen) {
      setSearch({ text: '', found: '' })
      setSearchOpen(false)
      return
    }
    // Drawn at once, so the phone opens its keyboard for this tap.
    flushSync(() => setSearchOpen(true))
    searchField.current.focus({ preventScroll: true })
  }

  // A search looks in all chores, so a pick closes it.
  function pickView(id) {
    if (searchOpen) {
      toggleSearch()
    }
    setView(id)
  }

  // The button goes away: the focus goes to the search field.
  function showAllChores() {
    setSearch({ text: '', found: '' })
    searchField.current.focus({ preventScroll: true })
  }

  function toggleEditing() {
    setSearch((current) => ({ ...current, found: '' }))
    setStartSheet(null)
    setEditView('all')
    setEditOn((on) => !on)
  }

  function addFirstChore() {
    setStartSheet({ mode: 'new', categoryId: '' })
    setEditOn(true)
  }

  function pointsContent() {
    if (points.error) {
      return <LoadFailed error={points.error} onRetry={points.reload} />
    }
    if (noteLoading) {
      return null
    }
    return (
      <div className="mt-3">
        <Reloading on={points.changing}>
          <PointsBar
            members={points.data.members}
            userId={user.id}
            period={pointsPeriod}
            onPeriodChange={pickPointsPeriod}
            winnerText={winner.text}
            showTip={tip.isShown && tasks.data?.tasks.length > 0 && !editing}
          />
        </Reloading>
      </div>
    )
  }

  function viewChoices() {
    const views = editing ? EDIT_VIEWS : choreViews(tasks.data.tasks)
    const shown = editing ? editView : shownView
    // One chore needs no choice.
    if (!editing && tasks.data.tasks.length < 2) {
      return null
    }
    return (
      <ChoiceRow
        key={editing ? 'edit' : 'log'}
        legend={editing ? 'Show chores to edit' : 'Show chores'}
        choices={views}
        // A picked category that is gone after a reload shows all of them again.
        picked={views.some(({ id }) => id === shown) ? shown : 'all'}
        onPick={editing ? setEditView : pickView}
        className="mt-1"
      />
    )
  }

  function choresContent() {
    if (tasks.error) {
      return <LoadFailed error={tasks.error} onRetry={tasks.reload} />
    }
    if (loading) {
      return <p className="mt-4 text-muted">Loading chores…</p>
    }
    const allTasks = tasks.data.tasks
    if (editing) {
      return (
        <ChoreEditor
          tasks={allTasks}
          search={search.text}
          view={editView}
          timeZone={user.group.timeZone}
          isOwner={user.role === 'owner'}
          initialSheet={startSheet}
          onChanged={handleEdited}
          onMissingAdded={handleMissingAdded}
          onFocusLost={() => editSwitch.current?.focus({ preventScroll: true })}
        />
      )
    }
    if (allTasks.length === 0) {
      return (
        <NoChoresYet canEdit={canEdit} members={points.data?.members} onAddFirst={addFirstChore} />
      )
    }
    const filter = search.text.trim() || search.found
    const shownTasks = allTasks.filter((task) => matchesSearch(task, filter))
    if (shownTasks.length === 0) {
      return (
        <NoChoreMatches
          name={filter.trim()}
          canEdit={canEdit}
          members={points.data?.members}
          onAdded={handleMissingAdded}
        />
      )
    }
    // "Your usual" waits while a search shows: it would show the same chores twice.
    const usualTasks = usual.ids.map((id) => allTasks.find((task) => task.id === id))
    return (
      <>
        <ChoreList
          tasks={shownTasks}
          user={user}
          view={shownView}
          usualTasks={filter ? [] : usualTasks}
          usualIsYours={usual.isYours}
          onLogged={handleLogged}
          onUndone={handleUndone}
          onListChanged={reloadList}
          newTaskId={newTaskId}
          onNewShown={() => setNewTaskId(null)}
        />
        {canEdit && !filter && shownView !== 'stale' && (
          <AddChore categoryId={pickedCategoryId(allTasks, shownView)} onAdded={handleAdded} />
        )}
        {!search.text && search.found && (
          <button type="button" onClick={showAllChores} className="button-text mx-auto mt-4">
            Show all chores
            <FoldIcon open={false} />
          </button>
        )}
      </>
    )
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-32">
      {/* The cat stretches by day and sleeps at night. In edit mode, the toolbox. */}
      <AppHeader
        art={
          editing ? (
            <PageArt name="pages/manage-toolbox" />
          ) : (
            <>
              <PageArt name="cats/stretch-day" className="day-only" lazy />
              <PageArt name="cats/sleep-night" className="night-only" lazy />
            </>
          )
        }
      />
      <ListTools
        heading={heading}
        hasChores={tasks.data?.tasks.length > 0}
        search={{
          isOpen: searchOpen,
          text: search.text,
          field: searchField,
          onType: (text) => setSearch({ text, found: '' }),
          onToggle: toggleSearch,
        }}
        editMode={canEdit ? { isOn: editing, onToggle: toggleEditing, button: editSwitch } : null}
      />
      {pointsContent()}
      {!loading && !tasks.error && viewChoices()}
      {choresContent()}
    </main>
  )
}
