// A part of a page that stands under the menu at the side of a wide window, such as the rooms on Chores.
// Only for a wide window: ask useIsWide first.

import { useContext } from 'react'
import { createPortal } from 'react-dom'
import { SideContext } from './sidePlace'

export default function Side({ children }) {
  const place = useContext(SideContext)
  return place && createPortal(children, place)
}
