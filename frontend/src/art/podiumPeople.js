// Who stands on the podium of the Household page (Podium.jsx): the top 3
// with points, their place and the letters on their step, in the order the
// steps stand from left to right.

// The spots in the points list, from left to right: 2nd, 1st, 3rd, so the
// winner stands in the middle. With 2 people: 2nd, 1st.
const LEFT_TO_RIGHT = [1, 0, 2]

// members: [{ id, username, points }], highest first, from /group/points.
export function podiumPeople(members) {
  const scorers = members.filter((member) => member.points > 0).slice(0, 3)
  const initials = scorers.map((member) => Array.from(member.username)[0].toUpperCase())

  const people = scorers.map((member, index) => {
    // 1 + the number of people with more points: a tie shares a place.
    const place = 1 + members.filter((other) => other.points > member.points).length
    // Two of them with the same initial get two letters each.
    const sameInitial = initials.filter((initial) => initial === initials[index]).length > 1
    const label = sameInitial ? Array.from(member.username).slice(0, 2).join('') : initials[index]
    return { id: member.id, place, label }
  })

  return LEFT_TO_RIGHT.filter((spot) => spot < people.length).map((spot) => people[spot])
}
