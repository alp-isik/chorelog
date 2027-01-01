// The row "Time off" in your card on People. It opens the sheet with the calendar (TimeOffSheet).

import { useState } from 'react'
import { PlusIcon } from '../components/icons'
import TimeOffSheet from './TimeOffSheet'

// daysOff: the loaded /days-off (useFetch).
export default function TimeOff({ daysOff }) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <div className="mt-3 border-t-2 border-ink/15">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
        className="button-row"
      >
        Time off
        <PlusIcon />
      </button>
      {isOpen && <TimeOffSheet daysOff={daysOff} onClose={() => setIsOpen(false)} />}
    </div>
  )
}
