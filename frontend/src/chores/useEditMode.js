// Edit mode on Chores: { isOn, startSheet, toggle, addFirstChore }. startSheet: the sheet that
// ChoreEditor opens at the start (see ChoreSheet), or null. The address /admin opens edit mode too (location state from
// App.jsx).

import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'

export function useEditMode(canEdit) {
  const location = useLocation()
  const navigate = useNavigate()
  const openedByAddress = location.state?.editing === true
  const [isOn, setIsOn] = useState(openedByAddress)
  const [startSheet, setStartSheet] = useState(null)

  // Only once: the browser would keep the state, and open edit mode again after Back or a reload.
  useEffect(() => {
    if (openedByAddress) {
      navigate('/', { replace: true })
    }
  }, [openedByAddress, navigate])

  function toggle() {
    setStartSheet(null)
    setIsOn((on) => !on)
  }

  function addFirstChore() {
    setStartSheet({ mode: 'new' })
    setIsOn(true)
  }

  return {
    // With canEdit, so a person who loses the admin role leaves edit mode.
    isOn: isOn && canEdit,
    startSheet,
    toggle,
    addFirstChore,
  }
}
