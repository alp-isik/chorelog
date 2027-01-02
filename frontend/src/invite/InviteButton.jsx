// "Invite someone": the big button under the list of people, and on Points for someone who is
// alone. It opens the sheet with the link and the code. Only admins have the code, so only they
// get the button. A trial has no code: a line says so.

import { useState } from 'react'
import { useAuth } from '../auth/useAuth'
import { PlusIcon } from '../components/icons'
import InviteSheet from './InviteSheet'

// household: the loaded /household (useFetch).
export default function InviteButton({ household }) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)

  if (user.household.trialEndsAt) {
    return (
      <p className="border-t-2 border-ink/15 pt-3 text-muted">
        In a trial you can&apos;t invite anyone. With an account, you send a link to the people you
        live with.
      </p>
    )
  }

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
