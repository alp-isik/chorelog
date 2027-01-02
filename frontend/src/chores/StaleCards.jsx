// The cards of "Not done in a while", in the list to log from and in edit mode: the oldest last log
// first, and the chores that nobody ever logged under their own heading.

import Cards from './Cards'

// logged, neverLogged: from notDoneInAWhile (lastLogged.js). rowsOf(list, isLogged) draws the rows of
// one of them.
export default function StaleCards({ logged, neverLogged, rowsOf }) {
  const isAlone = logged.length === 0 || neverLogged.length === 0
  const never = (
    <>
      <h2 className="flex min-h-12 items-center font-marker text-lg font-bold">Never logged</h2>
      {rowsOf(neverLogged, false)}
    </>
  )
  return (
    <>
      {logged.length > 0 && (
        <Cards
          cards={[{ id: 'logged', rows: logged.length, content: rowsOf(logged, true) }]}
          isAlone={isAlone}
        />
      )}
      {neverLogged.length > 0 && (
        <Cards
          cards={[{ id: 'never', rows: neverLogged.length, content: never }]}
          isAlone={isAlone}
        />
      )}
    </>
  )
}
