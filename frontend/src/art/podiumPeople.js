// Who stands on the podium of the Household page (Podium.jsx): the top 3
// with points and their place, in the order the steps stand from left to right.

// The spots in the points list, from left to right: 2nd, 1st, 3rd, so the
// winner stands in the middle. With 2 people: 2nd, 1st.
const LEFT_TO_RIGHT = [1, 0, 2]

// members: [{ id, username, points }], highest first, from /group/points. Gives
// them back with their place.
export function podiumPeople(members) {
  const scorers = members.filter((member) => member.points > 0).slice(0, 3)
  const people = scorers.map((member) => {
    // 1 + the number of people with more points: a tie shares a place.
    const place = 1 + members.filter((other) => other.points > member.points).length
    return { ...member, place }
  })

  return LEFT_TO_RIGHT.filter((spot) => spot < people.length).map((spot) => people[spot])
}
