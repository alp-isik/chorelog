// The points of everyone in the household, highest first.

import { podiumPeople } from '../art/podiumPeople'
import PointsRow from './PointsRow'

// members: [{ id, username, color, points }], highest first, from /group/points.
export default function PointsList({ members, userId }) {
  // 0 when nobody has points yet: then nobody is on top.
  const top = members[0]?.points ?? 0
  const onPodium = podiumPeople(members)

  return (
    <ol aria-label="Points" className="@container divide-y-2 divide-ink/15">
      {members.map((member) => (
        <PointsRow
          key={member.id}
          member={member}
          members={members}
          top={top}
          isMe={member.id === userId}
          place={onPodium.find((person) => person.id === member.id)?.place}
        />
      ))}
    </ol>
  )
}
