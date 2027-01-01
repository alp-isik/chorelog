// The names on the open screen of the log sheet, with the chips for a new one after them. In a
// kind they are chips. On the first screen they are tiles, the ones used most first, and the
// rest and the new ones are under "More", or right there when there are few tiles.

import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import Fold from './Fold'
import { NameChips, NameTiles } from './NameButtons'

const TILE_COUNT = 8

// kind: the open one, or null on the first screen. nameProps: what each NameButton gets.
// newChips: the chips for a name that is not on the list yet, or nothing where none can be
// added. ownPart: the open field for a name of your own, or nothing.
export default function SheetNames({ kind, names, nameProps, newChips, ownPart }) {
  // Not reset in a kind: "More" is still open on the way back.
  const [moreOpen, setMoreOpen] = useState(false)
  const morePart = useRef(null)
  const id = useId()

  if (kind) {
    return (
      <>
        <NameChips options={names} {...nameProps} className="mt-1">
          {newChips}
        </NameChips>
        {ownPart}
      </>
    )
  }

  const tiles = names.slice(0, TILE_COUNT)
  const rest = names.slice(TILE_COUNT)
  // The pencil shows every name.
  const showMore = moreOpen || nameProps.editing

  // The names under "More" are low in the sheet: they come into view.
  function toggleMore() {
    flushSync(() => setMoreOpen(!moreOpen))
    if (!moreOpen) {
      morePart.current.scrollIntoView({ block: 'nearest' })
    }
  }

  return (
    <>
      {tiles.length > 0 && <NameTiles options={tiles} {...nameProps} />}
      {rest.length === 0 && newChips && (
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
            {newChips && <ul className="mt-3 flex flex-wrap gap-x-2 gap-y-1.5">{newChips}</ul>}
            {ownPart}
          </div>
        </>
      )}
    </>
  )
}
