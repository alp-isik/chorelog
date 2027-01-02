// The home page in a household: a row of tools (ListTools), the points (in the period that this
// person picked last on this phone, here or on Points), a row of places that says which
// chores show (useChoreView), and the chores to log, with your usual ones on top (ChoresToLog).
//
// Admins also set up the chores and the rooms here: the pencil ("Edit list") turns on edit mode
// (ChoreEditor), and crossed out it turns it off. The row of places and its pick stay the same.
// "Add a chore" at the end of the list needs no edit mode: a new person looks there first.
//
// On a wide window it is a board: the places stand at the side, under the menu (RoomsAtSide), and the
// points at the right, on a note, with the dinner of tonight under it (DinnerNote).

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import ChoreEditor from '../editmode/ChoreEditor'
import { useNoChoresEver } from '../editmode/useNoChoresEver'
import { useFetch } from '../api/useFetch'
import PageArt from '../art/PageArt'
import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import { useKeptScroll } from '../browser/keptPlace'
import { useIsWide } from '../browser/useIsWide'
import { useOpenTabTap } from '../browser/useOpenTabTap'
import { usePageTitle } from '../browser/usePageTitle'
import BoardNotes from '../chores/BoardNotes'
import ChoresToLog from '../chores/ChoresToLog'
import { findSpot, goToSpot } from '../chores/listSpot'
import ListTools from '../chores/ListTools'
import { NoChoresYet } from '../chores/NoChores'
import { useLogEnd } from '../chores/notLogged'
import PlaceChoices from '../chores/PlaceChoices'
import PointsOverList from '../chores/PointsOverList'
import { useChoreSearch } from '../chores/useChoreSearch'
import { useChoreView } from '../chores/useChoreView'
import { useEditMode } from '../chores/useEditMode'
import { useOverList } from '../chores/useOverList'
import { useWaitForRooms } from '../chores/useWaitForRooms'
import Reloading from '../components/Reloading'
import DinnerNote from '../dinner/DinnerNote'
import { useDinner } from '../dinner/useDinner'
import AppHeader from '../layout/AppHeader'
import Corner from '../layout/Corner'
import { loggedText } from '../logbook/logMessages'
import LoadFailed from '../messages/LoadFailed'
import { useMessages } from '../messages/messages'
import { useHome } from '../rooms/useHome'
import '../layout/page-columns.css'

export default function ChoresPage() {
  const { user } = useAuth()
  const heading = usePageTitle('Chores')
  const canEdit = isAdmin(user)
  const chores = useFetch('/chores')
  const overList = useOverList(chores.data?.chores, user)
  const { showBriefly } = useMessages()
  const isWide = useIsWide()
  const search = useChoreSearch({ hasFixedField: isWide })
  const isSearchInRow = search.isOpen && !isWide
  const home = useHome()
  const editMode = useEditMode(canEdit)
  // The chore that was added just now, until its row shows.
  const [newChoreId, setNewChoreId] = useState(null)
  const editSwitch = useRef(null)
  const dinner = useDinner(chores.data?.chores, user.household.timeZone, isWide)
  const noChoresEver = useNoChoresEver(chores.data?.chores, canEdit)
  const restLoading = chores.loading || overList.loading || noChoresEver.loading
  const waitsForRooms = useWaitForRooms(home.isLoading, restLoading)
  const loading = restLoading || waitsForRooms
  // One chore needs no choice, but in edit mode the row has the way to the archived ones.
  const canPick = editMode.isOn
    ? chores.data !== null && !noChoresEver.isEmpty
    : chores.data?.chores.length > 1
  const choreView = useChoreView({
    chores: chores.data?.chores,
    home,
    isEditing: editMode.isOn,
    canPick,
    search,
    isWide,
  })
  const { view, placeRow, goToPlace } = choreView
  useKeptScroll(!loading)
  useOpenTabTap(reloadList)
  useLogEnd(user.id, reloadList)

  // The points, who won last month (a log can be for an older day), who did it last today in the
  // row, and the rooms.
  function reloadList() {
    overList.reload()
    chores.reload()
    home.reload()
    dinner.reload()
  }

  // useLogEnd loads the list again, also for a log of another tab.
  function handleLogged(answer) {
    showBriefly(loggedText(answer, user, home))
    search.keepFound()
  }

  // text: what was done in edit mode, when it needs a message.
  function handleEdited(text) {
    if (text) {
      showBriefly(text)
    }
    chores.reload()
  }

  // The new chore stands under its heading, which can be far up the list: its row comes into view
  // (useNewInView), also when only another room or category showed. otherPlace: the heading that it
  // stands under, when the form in edit mode started with another one.
  function handleAdded(chore, otherPlace) {
    const where = otherPlace ? ` It is under ${otherPlace}.` : ''
    handleEdited(`Added ${chore.name}.${where}`)
    setNewChoreId(chore.id)
    choreView.showNew(chore)
  }

  // Added from a search with no match.
  function handleMissingAdded(chore) {
    if (search.closeAfterAdd()) {
      handleAdded(chore)
    } else {
      handleEdited(`Added ${chore.name}.`)
    }
  }

  function focusHeading() {
    heading.current?.focus({ preventScroll: true })
  }

  function toggleEditing() {
    const spot = findSpot(placeRow.current)
    flushSync(() => {
      search.forgetFound()
      choreView.forgetEditViews()
      editMode.toggle()
    })
    goToSpot(spot, placeRow.current)
  }

  // It waits for the points over it, so it does not move. In edit mode nobody logs.
  function dinnerContent() {
    if (loading || dinner.loading || !dinner.chore || editMode.isOn) {
      return null
    }
    return (
      <DinnerNote
        key={dinner.chore.id}
        chore={dinner.chore}
        yesterday={dinner.yesterday}
        user={user}
        onLogged={handleLogged}
        onListChanged={reloadList}
        onFocusLost={focusHeading}
      />
    )
  }

  function choresContent() {
    if (chores.error) {
      return <LoadFailed error={chores.error} onRetry={chores.reload} />
    }
    if (loading) {
      return <p className="mt-group text-muted">Loading chores…</p>
    }
    const allChores = chores.data.chores
    if (editMode.isOn) {
      return (
        <ChoreEditor
          chores={allChores}
          search={search.text}
          view={view}
          archivedHere={choreView.archivedHere}
          timeZone={user.household.timeZone}
          isOwner={user.role === 'owner'}
          initialSheet={editMode.startSheet}
          onChanged={handleEdited}
          onAdded={handleAdded}
          onMissingAdded={handleMissingAdded}
          newChoreId={newChoreId}
          onNewShown={() => setNewChoreId(null)}
          onShowWholeHome={() => goToPlace('home')}
          onFocusLost={() => editSwitch.current?.focus({ preventScroll: true })}
        />
      )
    }
    if (allChores.length === 0) {
      return (
        <NoChoresYet
          canEdit={canEdit}
          members={overList.members}
          onAddFirst={editMode.addFirstChore}
        />
      )
    }
    return (
      <ChoresToLog
        chores={allChores}
        user={user}
        members={overList.members}
        canEdit={canEdit}
        search={search}
        view={view}
        canPick={canPick}
        usual={overList.usual}
        newChoreId={newChoreId}
        onNewShown={() => setNewChoreId(null)}
        onLogged={handleLogged}
        onListChanged={reloadList}
        onFocusLost={focusHeading}
        onAdded={handleAdded}
        onMissingAdded={handleMissingAdded}
        onOpenPlace={goToPlace}
      />
    )
  }

  const points = (
    <PointsOverList
      overList={overList}
      userId={user.id}
      showTip={overList.hasTip && chores.data?.chores.length > 0 && !editMode.isOn}
      isTall={isWide}
    />
  )

  // The cat stretches by day and sleeps at night. In edit mode, the toolbox.
  const art = editMode.isOn ? (
    <PageArt name="pages/manage-toolbox" />
  ) : (
    <>
      <PageArt name="cats/stretch-day" className="day-only" lazy />
      <PageArt name="cats/sleep-night" className="night-only" lazy />
    </>
  )

  return (
    <main className="board @container page page-with-tabs">
      <AppHeader art={art} />
      <div className="board-main">
        <ListTools
          heading={heading}
          hasChores={chores.data?.chores.length > 0}
          search={search}
          editMode={
            canEdit ? { isOn: editMode.isOn, onToggle: toggleEditing, button: editSwitch } : null
          }
          isWide={isWide}
        />
        <Corner />
        {/* An open search has the room of the points too: the keyboard covers half of the screen. */}
        {!isWide && !isSearchInRow && points}
        {/* The row sticks as long as this part is in sight, and that is all of the list. 6px: the row
            would cover the focus ring of the search field. */}
        <div className={`${canPick ? 'place-list' : ''} ${isSearchInRow ? 'mt-[6px]' : ''}`}>
          {!loading && !chores.error && canPick && (
            <PlaceChoices
              choreView={choreView}
              chores={chores.data.chores}
              home={home}
              isWide={isWide}
            />
          )}
          <Reloading on={chores.changing || home.changing}>{choresContent()}</Reloading>
        </div>
      </div>
      {isWide && (
        <BoardNotes art={art}>
          {points}
          {dinnerContent()}
        </BoardNotes>
      )}
    </main>
  )
}
