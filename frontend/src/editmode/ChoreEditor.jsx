// Admin: the chore list in edit mode on Chores. Each chore has a pencil and a button that archives it, and
// a box to pick it: what can be done with the picked ones stands under the list (PickedChores).
// They stand in the same order as in the list to log from, and each place ends with "Add a chore" for
// it (EditList). In a home with rooms, the floors and the rooms change here too (HomeEditor). A category
// has edit and delete. The forms open in a sheet over the list, so the place in it stays.
//
// The row of places over the list (ChoresPage) picks the view: all chores, one place, the archived
// ones, the ones with no points, or the ones not done in a while (chores/lastLogged.js).

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useFetch } from '../api/useFetch'
import { roomsForChore } from '../rooms/roomsOfChore'
import { floorView } from '../rooms/roomViews'
import { sharedRoomsText } from '../rooms/roomsWord'
import { useHome } from '../rooms/useHome'
import ArchivedChores from './ArchivedChores'
import ChoreSheet from './ChoreSheet'
import EditList from './EditList'
import EditRow from './EditRow'
import FloorSheet from './FloorSheet'
import PickedChores from './PickedChores'
import RoomSheet from './RoomSheet'
import { useListChanges } from './useListChanges'
import { usePickedChores } from './usePickedChores'

// view: which chores show (choreViews.js). archivedHere: from useArchivedHere.
// initialSheet: a sheet to open at the start, or null (see ChoreSheet).
// onChanged loads the chores again, and gets a message when one says what was done.
// onAdded gets a new chore, and the heading that it stands under when that is not the one of the button.
// onMissingAdded gets the chore added from a search with no match.
// newChoreId: the chore that was added just now, or null. Its row comes into view, and then
// onNewShown runs. onShowWholeHome picks the whole home in the row.
// onFocusLost moves the focus on when the focused button went away with its row or heading.
export default function ChoreEditor({
  chores,
  search,
  view,
  archivedHere,
  timeZone,
  isOwner,
  initialSheet,
  onChanged,
  onAdded,
  onMissingAdded,
  newChoreId,
  onNewShown,
  onShowWholeHome,
  onFocusLost,
}) {
  const categories = useFetch('/categories')
  const home = useHome()
  // Of a chore (see ChoreSheet), or { mode: 'room', room, floorId } and { mode: 'floor', floor }.
  const [sheet, setSheet] = useState(initialSheet)
  const { shownChores, isArchived } = archivedHere
  const { floors, rooms } = home
  // A room or a floor was saved, and the list does not show it yet.
  const isPlaceSaved = useRef(false)

  function moveLostFocus() {
    if (document.activeElement === document.body) {
      onFocusLost()
    }
  }

  // The heading that opened the sheet goes away with its room.
  const handleHomeLoaded = useEffectEvent(() => {
    if (isPlaceSaved.current) {
      isPlaceSaved.current = false
      moveLostFocus()
    }
  })
  useEffect(() => {
    handleHomeLoaded()
  }, [floors, rooms])

  const { list, pickedIds, togglePick, handlePickedSaved } = usePickedChores({
    chores,
    onFocusLost,
    moveLostFocus,
  })

  // For a change of both: a deleted category moves its chores to "Other".
  function reloadAll(message) {
    onChanged(message)
    categories.reload()
  }

  const { save, archive, archivePicked, bringBack, saveCategory, deleteCategory } = useListChanges({
    archivedHere,
    reloadAll,
    onFocusLost,
  })

  // A slow save closes only its own sheet: the person may have closed it, and
  // type in the next one.
  function closeSheet(savedSheet) {
    setSheet((current) => (current === savedSheet ? null : current))
  }

  // A chore of a room that went can move under another heading.
  function handlePlaceSaved(message) {
    isPlaceSaved.current = true
    closeSheet(sheet)
    home.reload()
    reloadAll(message)
  }

  // Somebody else can have taken out the room of the button that opened it.
  function closePlaceSheet() {
    flushSync(() => setSheet(null))
    moveLostFocus()
  }

  function handleAdded(chore, otherPlace) {
    closeSheet(sheet)
    // The save may have made a category.
    categories.reload()
    onAdded(chore, otherPlace)
  }

  function handleSaved(name, movedTo) {
    closeSheet(sheet)
    // The categories too: the save may have made one.
    reloadAll(movedTo ? `Saved ${name}. It is under ${movedTo} now.` : `Saved ${name}.`)
  }

  // The pencil that opened the sheet goes away with its row.
  function handleDeleted(name) {
    flushSync(() => closeSheet(sheet))
    reloadAll(`Deleted ${name}.`)
    onFocusLost()
  }

  // room: the one that the rows stand under, between other rooms. A new chore of two bathrooms comes
  // into view under the first one that shows.
  function rowsOf(rowChores, detail, room = null) {
    const isShown = ({ floorId }) => view === 'all' || floorView({ id: floorId }) === view
    const isHere = (chore) => !room || roomsForChore(chore, home).find(isShown).id === room.id
    return (
      <ul className="card-rows divide-y-2 divide-ink/15">
        {rowChores.map((chore) => (
          <EditRow
            key={chore.id}
            chore={chore}
            detail={detail(chore)}
            sharedRooms={sharedRoomsText(chore, home)}
            onEdit={() => setSheet({ mode: 'edit', choreId: chore.id })}
            isArchived={isArchived(chore.id)}
            isPicked={pickedIds.includes(chore.id)}
            onPick={(row) => togglePick(chore, row)}
            onArchive={() => archive(chore)}
            onBringBack={() => bringBack(chore)}
            isNew={chore.id === newChoreId && isHere(chore)}
            onShown={onNewShown}
          />
        ))}
      </ul>
    )
  }

  function openSheet() {
    const props = { home, onSaved: handlePlaceSaved, onClose: closePlaceSheet }
    if (sheet.mode === 'room') {
      return <RoomSheet room={sheet.room} floorId={sheet.floorId} {...props} />
    }
    if (sheet.mode === 'floor') {
      return <FloorSheet floor={sheet.floor} {...props} />
    }
    return (
      <ChoreSheet
        sheet={sheet}
        chores={chores}
        timeZone={timeZone}
        categories={categories}
        onAdded={handleAdded}
        onSaved={handleSaved}
        onDeleted={handleDeleted}
        onListChanged={() => onChanged()}
        onClose={() => setSheet(null)}
      />
    )
  }

  // On a wide window the first card starts on the line of every other page, as in ChoreList.
  return (
    <div ref={list} className="mt-part wide:mt-near">
      {view === 'archived' ? (
        <ArchivedChores search={search} isOwner={isOwner} save={save} />
      ) : (
        <EditList
          chores={chores}
          shownChores={shownChores}
          categories={categories.data?.categories}
          home={home}
          search={search}
          view={view}
          timeZone={timeZone}
          rowsOf={rowsOf}
          onOpen={setSheet}
          onSaveCategory={saveCategory}
          onDeleteCategory={deleteCategory}
          onMissingAdded={onMissingAdded}
          onShowWholeHome={onShowWholeHome}
        />
      )}
      {view !== 'archived' && shownChores.length > 0 && (
        <PickedChores
          picked={shownChores.filter(({ id }) => pickedIds.includes(id))}
          categories={categories}
          onArchive={archivePicked}
          onSaved={handlePickedSaved}
          onChanged={reloadAll}
        />
      )}
      {sheet && openSheet()}
    </div>
  )
}
