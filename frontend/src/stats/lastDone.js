// The "Done lately" notes on Stats, from the chore list (GET /tasks), which
// has the time of the last log of each chore and each option. One note per
// chore that was logged, newest first. Each has the option of its last log,
// if any.

import { lastLoggedTime } from '../tasks/time'

export function lastDoneChores(tasks) {
  return tasks
    .filter((task) => task.lastLoggedAt)
    .map((task) => ({
      id: task.id,
      name: task.name,
      lastLoggedAt: task.lastLoggedAt,
      // The chore's last log is its option's last log too.
      option: task.options.find((option) => option.lastLoggedAt === task.lastLoggedAt) ?? null,
    }))
    .sort((a, b) => lastLoggedTime(b) - lastLoggedTime(a) || a.name.localeCompare(b.name))
}
