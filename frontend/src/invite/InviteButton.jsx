// "Invite someone": the big button under the list of people, and on Points for someone who is
// alone. It opens the sheet with the link and the code. Only admins have the code, so only they
// get the button.

import { useState } from 'react'
import { PlusIcon } from '../components/icons'
import InviteSheet from './InviteSheet'

// household: the loaded /group (useFetch).
export default function InviteButton({ household }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="@container">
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
      {open && <InviteSheet household={household} onClose={() => setOpen(false)} />}
    </div>
  )
}
