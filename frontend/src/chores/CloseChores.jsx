// The chores that have only some of the searched words, over the way to add a new one: "Close to that".
// The same in the list and in edit mode.

import Cards from './Cards'

// children: the rows. count: how many.
export default function CloseChores({ count, children }) {
  const content = (
    <>
      <h2 className="flex min-h-12 items-center font-marker text-lg font-bold text-muted">
        Close to that
      </h2>
      {children}
    </>
  )
  return <Cards cards={[{ id: 'close', rows: count, content }]} isAlone />
}
