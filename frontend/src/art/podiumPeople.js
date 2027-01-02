// Who stands on the podium of the Points page (Podium.jsx): everyone with points on
// the first 3 places, in the order the steps stand from left to right. A tie shares a
// place, so more than 3 people can stand there.

// members: [{ id, username, points }], highest first, from /household/points. Gives
// them back with their place.
export function podiumPeople(members) {
  const scorers = members.filter((member) => member.points > 0)
  const people = scorers
    // 1 + the number of people with more points.
    .map((member) => ({
      ...member,
      place: 1 + scorers.filter((other) => other.points > member.points).length,
    }))
    .filter((person) => person.place <= 3)

  // The second in the list stands at the left of the first, the rest at the right.
  const [first, second, ...rest] = people
  return [second, first, ...rest].filter(Boolean)
}
