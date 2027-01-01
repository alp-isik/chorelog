// [{ id, name, picture, tasks }]. The API sorts by category name; tasks with no
// category go last, under "Other".
export function groupByCategory(tasks) {
  const groups = []
  const other = { id: 'none', name: 'Other', tasks: [] }

  for (const task of tasks) {
    if (!task.category) {
      other.tasks.push(task)
      continue
    }
    let group = groups.find((existing) => existing.id === task.category.id)
    if (!group) {
      const { id, name, picture } = task.category
      group = { id, name, picture, tasks: [] }
      groups.push(group)
    }
    group.tasks.push(task)
  }

  if (other.tasks.length > 0) {
    groups.push(other)
  }
  return groups
}
