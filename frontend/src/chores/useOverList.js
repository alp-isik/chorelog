// What stands over the list on the Chores page, and is there before it, so no row moves under a finger
// after it shows: the points, with who won last month and the tip for a new person, and "Your usual".

import { useFetch } from '../api/useFetch'
import { isAdmin } from '../auth/roles'
import { useNotePeriod } from '../points/pointsPeriod'
import { showsPoints } from '../points/pointsShown'
import { useFirstLogTip } from '../points/useFirstLogTip'
import { useMonthWinner } from '../points/useMonthWinner'
import { useUsualChores } from './useUsualChores'

// chores: the chores of the household, or undefined while they load.
//
// Returns:
// - points: from useFetch, with no data in a household that hides them. period, setPeriod: their period.
// - members: the people, or undefined for an admin of a household that hides the points.
// - usual: from useUsualChores.
// - hasTip: the tip on how to log shows (useFirstLogTip). winnerText: see useMonthWinner.
// - loading: for one or more of these, the list must wait.
// - reload(): loads the points, the people and the winner again. "Your usual" stays for this visit.
export function useOverList(chores, user) {
  const [period, setPeriod] = useNotePeriod(user.id)
  const showPoints = showsPoints(user)
  const points = useFetch(showPoints ? `/household/points?period=${period}` : null)
  // The points have the people too. Without them, a member still reads who can add a chore.
  const household = useFetch(showPoints || isAdmin(user) ? null : '/household')
  const usual = useUsualChores(chores, user)
  const tip = useFirstLogTip(points, usual, user.id)
  const winner = useMonthWinner(user, points.data?.members.length)

  function reload() {
    points.reload()
    household.reload()
    winner.reload()
  }

  return {
    points,
    period,
    setPeriod,
    members: points.data?.members ?? household.data?.household.members,
    usual,
    hasTip: tip.isShown,
    winnerText: winner.text,
    loading: points.loading || household.loading || usual.loading || tip.loading || winner.loading,
    reload,
  }
}
