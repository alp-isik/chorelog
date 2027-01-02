// The points and the streak of everyone in the household, highest points first.

import { podiumPeople } from '../art/podiumPeople'
import PointsRow from './PointsRow'

// members: [{ id, username, color, points }], highest first, from /household/points.
// streaks: [{ id, streak, days }] from /household/streaks, or undefined while they load. onOpen gets
// the person whose row was tapped.
export default function PointsList({ members, streaks, userId, onOpen }) {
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
          streak={streaks?.find((person) => person.id === member.id)}
          onOpen={onOpen}
        />
      ))}
    </ol>
  )
}
