// The words on the way back, for the address of the page before (state.back):
// "/", "/people", "/login?join=BCDFGHJK", "/stats?person=2" or
// "/stats/how-often?period=month".
export function backLabel(back) {
  if (back === '/') {
    return 'Back to Chores'
  }
  if (back === '/people') {
    return 'Back to People'
  }
  if (back === '/people/settings') {
    return 'Back to Settings'
  }
  if (back === '/register') {
    return 'Back to Make an account'
  }
  if (back.startsWith('/login')) {
    return 'Back to Log in'
  }
  if (back.startsWith('/stats/how-often')) {
    return 'Back to How often'
  }
  return 'Back to Stats'
}
