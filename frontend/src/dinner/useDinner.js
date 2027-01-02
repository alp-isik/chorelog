// What the dinner note on Chores needs (DinnerNote): the chore of dinner, and its logs of yesterday.

import { useFetch } from '../api/useFetch'
import { activeOptions } from '../chores/chorePoints'
import { listHasKinds } from '../logsheet/nameOrder'
import { dayBefore } from '../time/time'
import { useToday } from '../time/useToday'

// The chore with the kinds of dinner on its list, or null. Not by its name alone: "Clean up after
// dinner" is no dinner, and one without a list has nothing to pick.
function findDinner(chores) {
  return chores.find((chore) => chore.hasOptions && listHasKinds(activeOptions(chore))) ?? null
}

// chores: those of the household, or nothing yet. isOn: the note has a place. Returns { chore, yesterday, loading,
// reload }. yesterday: the logs, the newest first, or null when they did not load.
export function useDinner(chores, timeZone, isOn) {
  const day = dayBefore(useToday(timeZone))
  const chore = isOn && chores ? findDinner(chores) : null
  const logs = useFetch(chore && `/chores/${chore.id}/logs?from=${day}&to=${day}`)
  return {
    chore,
    // Another day or another chore still has the old logs until the new ones are there.
    yesterday: logs.changing || logs.error ? null : (logs.data?.logs ?? null),
    loading: logs.loading,
    reload: logs.reload,
  }
}
