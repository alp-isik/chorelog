// The household's chores, grouped by where they are done (HomeChores) and by category, with "Your
// usual" on top while all of them show, or "Usual at home" in the first days of a person. With no
// groups, an "All chores" heading under "Your usual" keeps the rest from looking like part of it. The
// row of places (PlacePicker) can also pick one floor or room, one category or the chores of the
// whole home, or the chores not done in a while (7 days or more, for a chore of rooms in one of them):
// the oldest last log first, and the never logged ones at the end.

import { useState } from 'react'
import CategoryHeading from '../categories/CategoryHeading'
import { groupsOfHome } from '../rooms/choreGroups'
import { floorView, pickedPlace, REST } from '../rooms/roomViews'
import { useHome } from '../rooms/useHome'
import { useToday } from '../time/useToday'
import Cards from './Cards'
import ChoreRow from './ChoreRow'
import CloseChores from './CloseChores'
import HomeChores from './HomeChores'
import { NONE_FOR_A_WHILE, notDoneInAWhile, whatWaits } from './lastLogged'
import { roomsOfUsual } from './lastRooms'
import PlaceChores, { PlaceRows } from './PlaceChores'
import StaleCards from './StaleCards'

// usualChores: your usual chores, in their order. They show twice: on top, and in their group.
// usualIsYours: false while the household's chores fill them up. lastRooms: Map(chore id -> the rooms that
// this person did the last time, or null): one tap in "Your usual" logs those. view: 'all', 'stale' (not done
// in a while), the id of a floor (floorView), of a room (roomView) or of a group, such as 'home', a category
// or 'none', or 'rest' for what is on no floor.
// user: the person who looks. onLogged gets the API's answer to a log. onListChanged loads the list
// again: after an undo, a new name in the log sheet, or a chore that turned out to be gone.
// onFocusLost moves the focus on when a row went away with it.
// newChoreId: a chore that was added just now, or null. Its row comes into view, and then onNewShown
// runs. isSearch: only the found chores show, each one once. isClose: they are only close to the search.
export default function ChoreList({
  chores: choresNow,
  usualChores: usualNow,
  usualIsYours,
  lastRooms,
  view,
  user,
  onLogged,
  onListChanged,
  onFocusLost,
  newChoreId,
  onNewShown,
  isSearch,
  isClose,
}) {
  const todayKey = useToday(user.household.timeZone)
  // While a log sheet is open, the list keeps its rows where they stand, also when a room is gone or
  // a chore moved: in another group the row would start anew, and its sheet would close with the note.
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const home = useHeld(useHome(), isSheetOpen)
  const chores = useHeld(choresNow, isSheetOpen)
  const usualChores = useHeld(usualNow, isSheetOpen)
  // The row itself has the chore of now, such as with a new name on its list.
  const newest = (chore) => choresNow.find(({ id }) => id === chore.id) ?? chore
  const rowProps = {
    newest,
    user,
    todayKey,
    onLogged,
    onListChanged,
    onFocusLost,
    newChoreId,
    onNewShown,
    onSheetOpen: setIsSheetOpen,
  }

  const place = pickedPlace(view, home)
  const groups = groupsOfHome(chores, home)
  const isStale = view === 'stale'
  // One that is gone after a reload shows all of them again.
  const pickedGroup = groups.find((group) => group.id === view)
  // A floor or a room that is gone too, until the page picks All.
  const isAll = !isStale && !place && !pickedGroup && !isFloorOf(view, home)
  const isByFloor = home.rooms.length > 0 && !isSearch && !pickedGroup
  const shownGroups = pickedGroup ? [pickedGroup] : groups
  const showUsual = isAll && usualChores.length > 0
  // With no groups at all, an "Other" heading says nothing.
  const hasGroups = groups.length > 1 || groups[0].id !== 'none'

  const usual = showUsual ? usualCard() : null

  function usualCard() {
    const props = { ...rowProps, isInAll: isByFloor, saysPlace: true, namesRooms: true }
    const choreRows = usualChores.map((chore) => ({
      chore,
      rooms: roomsOfUsual(chore, lastRooms.get(chore.id), home),
    }))
    return {
      id: 'your-usual',
      rows: choreRows.length,
      content: (
        <>
          <CategoryHeading
            name={usualIsYours ? 'Your usual' : 'Usual at home'}
            picture="your-usual"
          />
          <PlaceRows choreRows={choreRows} rowProps={props} />
        </>
      ),
    }
  }

  // In a search, and in a home with no rooms.
  function groupCard(group) {
    return {
      id: group.id,
      rows: group.chores.length,
      content: (
        <>
          {hasGroups && (!pickedGroup || home.rooms.length > 0) && (
            <CategoryHeading name={group.name} picture={group.picture} />
          )}
          {!hasGroups && showUsual && <CategoryHeading name="All chores" />}
          <ChoreRows
            chores={group.chores}
            rowProps={{ ...rowProps, isInGroup: Boolean(pickedGroup) }}
          />
        </>
      ),
    }
  }

  function content() {
    if (isClose) {
      return (
        <CloseChores count={chores.length}>
          <ChoreRows chores={chores} rowProps={{ ...rowProps, saysPlace: true }} />
        </CloseChores>
      )
    }
    if (isStale) {
      return <StaleChores chores={chores} home={home} rowProps={rowProps} />
    }
    if (place) {
      return <PlaceChores chores={chores} place={place} rowProps={rowProps} />
    }
    if (isByFloor) {
      const homeView = isAll ? 'all' : view
      return (
        <HomeChores chores={chores} home={home} usual={usual} view={homeView} rowProps={rowProps} />
      )
    }
    return (
      <>
        {usual && <Cards cards={[usual]} />}
        <Cards cards={shownGroups.map(groupCard)} isAlone={!usual && shownGroups.length === 1} />
      </>
    )
  }

  // The same room over all chores of a home and over one place, so a pick does not move the list. On a
  // wide window the first card starts on the line of every other page.
  return (
    <div className={`chore-parts ${home.rooms.length > 0 ? 'mt-part wide:mt-near' : 'mt-near'}`}>
      {content()}
    </div>
  )
}

// Is this view a whole floor of a home with floors, or all that is on none?
function isFloorOf(view, home) {
  return (
    home.floors.length > 1 &&
    (view === REST || home.floors.some((floor) => floorView(floor) === view))
  )
}

// The value of now, or while isHeld, the last one before.
function useHeld(value, isHeld) {
  const [last, setLast] = useState(value)
  if (!isHeld && last !== value) {
    setLast(value)
  }
  return isHeld ? last : value
}

function ChoreRows({ chores, rowProps: { newest, ...rowProps } }) {
  return (
    <ul className="card-rows divide-y-2 divide-ink/15">
      {chores.map((chore) => (
        <ChoreRow key={chore.id} chore={newest(chore)} {...rowProps} />
      ))}
    </ul>
  )
}

// The order is the one from when the list opened: a log here moves no row. Of a chore that was done in
// some rooms, a row shows and logs only the ones that wait. When none waits any more, the row stays
// with the rooms that it had.
function StaleChores({ chores, home, rowProps: { newest, ...rowProps } }) {
  const { timeZone } = rowProps.user.household
  const [choresAtStart] = useState(() => new Map(chores.map((chore) => [chore.id, chore])))
  const atStart = (chore) => choresAtStart.get(chore.id) ?? chore
  const { logged, neverLogged } = notDoneInAWhile(chores.map(atStart), home, timeZone)
  if (logged.length === 0 && neverLogged.length === 0) {
    return <p className="text-lg text-muted">{NONE_FOR_A_WHILE}</p>
  }

  function rowsOf(waiting, showLastDone) {
    return (
      <ul className="card-rows divide-y-2 divide-ink/15">
        {waiting.map(({ id }) => {
          const chore = chores.find((one) => one.id === id)
          const waits = whatWaits(chore, home, timeZone)
          const { rooms } = waits ?? whatWaits(atStart(chore), home, timeZone)
          return (
            <ChoreRow
              key={id}
              chore={newest(chore)}
              hereRooms={rooms}
              isWhatIsLeft={Boolean(waits?.rooms)}
              showLastDone={showLastDone}
              saysPlace
              {...rowProps}
            />
          )
        })}
      </ul>
    )
  }

  return <StaleCards logged={logged} neverLogged={neverLogged} rowsOf={rowsOf} />
}
