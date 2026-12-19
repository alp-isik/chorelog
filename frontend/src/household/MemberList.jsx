// The people in the household, highest points first. The API checks the same
// rules as the actions here.

import { podiumPeople } from '../art/podiumPeople'
import { actionsFor } from './memberActions'
import MemberRow from './MemberRow'

// members: [{ id, username, role, points }], highest first, from
// /group/points. focusAfterChange: the heading that takes the focus after a
// change.
export default function MemberList({ members, me, focusAfterChange, onChanged }) {
  // 0 when nobody has points yet: then nobody is on top.
  const top = members[0]?.points ?? 0
  // A change can build the row again or take it away, with the button that
  // had the focus: after a change that worked, the focus moves to the
  // heading, without a jump to the top. Someone who is gone already needs no
  // change: then the API's text says that. Any other error throws, and the row
  // shows it.
  async function saveRow(request, changes) {
    let { message } = changes
    try {
      await request()
    } catch (error) {
      if (error.status !== 404) {
        // It may be saved, and only the answer got lost: then the list shows it.
        onChanged({ ...changes, message: null })
        throw error
      }
      message = error.message
    }
    focusAfterChange.current?.focus({ preventScroll: true })
    onChanged({ ...changes, message })
  }

  // When any row has a "⋯" button, the others keep its room, so the bars line up.
  const hasActions = members.some((member) => actionsFor(me, member).length > 0)
  const onPodium = podiumPeople(members)

  return (
    <ol aria-label="Points" className="divide-y-2 divide-ink/15">
      {members.map((member) => (
        <MemberRow
          key={member.id}
          member={member}
          members={members}
          top={top}
          isMe={member.id === me.id}
          place={onPodium.find((person) => person.id === member.id)?.place}
          actions={actionsFor(me, member)}
          keepActionsRoom={hasActions}
          onAction={saveRow}
        />
      ))}
    </ol>
  )
}
