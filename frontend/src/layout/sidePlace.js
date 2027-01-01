// The place under the menu at the side of a wide window (HouseholdLayout). Side.jsx puts a part of a page
// there. Null until it is drawn, and undefined on a page with no side, such as "Log in".

import { createContext } from 'react'

export const SideContext = createContext(undefined)
