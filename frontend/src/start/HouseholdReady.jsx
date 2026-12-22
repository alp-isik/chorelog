// After a start: the invite code and link of the new household, to share before going on.

import InviteCode from '../invite/InviteCode'
import ShareInvite from '../invite/ShareInvite'
import ErrorMessage from '../messages/ErrorMessage'

export default function HouseholdReady({ household, onContinue, error }) {
  return (
    <section>
      <p className="mt-3 text-lg">
        Invite the people you live with. They join with this code, or with the link in the invite.
        You can also do it later, on People.
      </p>
      <div className="mt-6">
        <InviteCode code={household.inviteCode} />
      </div>
      <ShareInvite name={household.name} code={household.inviteCode} />
      <button type="button" onClick={onContinue} className="button-primary mt-10">
        Go to my household
      </button>
      <ErrorMessage text={error} className="mt-3" />
    </section>
  )
}
