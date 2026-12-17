// Who stands on the podium of the Household page (Podium.jsx): the top 3
// with points, their place and the letters on their step.

// members: [{ id, username, points }], highest first, from /group/points.
export function podiumPeople(members) {
  const scorers = members.filter((member) => member.points > 0).slice(0, 3)
  const initials = scorers.map((member) => Array.from(member.username)[0].toUpperCase())

  return scorers.map((member, index) => {
    // 1 + the number of people with more points: a tie shares a place.
    const place = 1 + members.filter((other) => other.points > member.points).length
    // Two of them with the same initial get two letters each.
    const sameInitial = initials.filter((initial) => initial === initials[index]).length > 1
    const label = sameInitial ? Array.from(member.username).slice(0, 2).join('') : initials[index]
    return { id: member.id, place, label }
  })
}
