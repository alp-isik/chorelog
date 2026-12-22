// The words on the way back, for the address of the page before (state.back):
// "/", "/people", "/stats?person=2" or
// "/stats/how-often?period=month".
export function backLabel(back) {
  if (back === '/') {
    return 'Back to Chores'
  }
  if (back === '/people') {
    return 'Back to People'
  }
  if (back.startsWith('/stats/how-often')) {
    return 'Back to How often'
  }
  return 'Back to Stats'
}
