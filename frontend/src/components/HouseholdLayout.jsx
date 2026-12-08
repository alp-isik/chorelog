// Every page in a household: the page, with the tab bar under it.
// The pages keep room at the bottom (pb-32), so the bar never hides
// their last line.

import { Outlet } from 'react-router'
import BottomNav from './BottomNav'

export default function HouseholdLayout() {
  return (
    <>
      <Outlet />
      <BottomNav />
    </>
  )
}
