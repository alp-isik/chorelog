// What the dinner note on Chores needs (DinnerNote): the chore of dinner, and its logs of yesterday.

import { useFetch } from '../api/useFetch'
import { activeOptions } from '../chores/chorePoints'
import { listHasKinds } from '../logsheet/nameOrder'
import { dayBefore } from '../time/time'
import { useToday } from '../time/useToday'

// The chore with the kinds of dinner on its list, or null. Not by its name alone: "Clean up after
// dinner" is no dinner, and one without a list has nothing to pick.
function findDinner(tasks) {
  return tasks.find((task) => task.hasOptions && listHasKinds(activeOptions(task))) ?? null
}

// tasks: the chores, or nothing yet. isOn: the note has a place. Returns { task, yesterday, loading,
// reload }. yesterday: the logs, the newest first, or null when they did not load.
export function useDinner(tasks, timeZone, isOn) {
  const day = dayBefore(useToday(timeZone))
  const task = isOn && tasks ? findDinner(tasks) : null
  const logs = useFetch(task && `/tasks/${task.id}/completions?from=${day}&to=${day}`)
  return {
    task,
    // Another day or another chore still has the old logs until the new ones are there.
    yesterday: logs.changing || logs.error ? null : (logs.data?.completions ?? null),
    loading: logs.loading,
    reload: logs.reload,
  }
}
