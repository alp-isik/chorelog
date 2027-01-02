// [{ id, name, picture, chores }]. The API sorts by category name; chores with no
// category go last, under "Other".
export function groupByCategory(chores) {
  const groups = []
  const other = { id: 'none', name: 'Other', chores: [] }

  for (const chore of chores) {
    if (!chore.category) {
      other.chores.push(chore)
      continue
    }
    let group = groups.find((existing) => existing.id === chore.category.id)
    if (!group) {
      const { id, name, picture } = chore.category
      group = { id, name, picture, chores: [] }
      groups.push(group)
    }
    group.chores.push(chore)
  }

  if (other.chores.length > 0) {
    groups.push(other)
  }
  return groups
}
