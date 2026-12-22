// "Invite someone": a round plus over the list of people, and a big button in words for someone
// who is alone, on People and on Points. It opens the sheet with the link and the code. Only
// admins have the code, so only they get the button.

import { useState } from 'react'
import { PlusIcon } from '../components/icons'
import InviteSheet from './InviteSheet'

// household: the loaded /group (useFetch). round: only the plus.
export default function InviteButton({ household, round = false }) {
  const [open, setOpen] = useState(false)

  return (
    <div className={round ? undefined : '@container'}>
      {round ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-label="Invite someone"
          title="Invite someone"
          className="button-icon"
        >
          <PlusIcon />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          className="button-primary mt-4 flex items-center justify-center gap-2 px-2"
        >
          {/* With large text, the words need its room. */}
          <span className="@max-[14rem]:hidden">
            <PlusIcon />
          </span>
          Invite someone
        </button>
      )}
      {open && <InviteSheet household={household} onClose={() => setOpen(false)} />}
    </div>
  )
}
