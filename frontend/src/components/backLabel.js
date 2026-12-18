// The words on the way back, for the address of the page before (state.back):
// "/", "/profile" or "/stats?period=month".
export function backLabel(back) {
  if (back === '/') {
    return 'Back to Chores'
  }
  if (back === '/profile') {
    return 'Back to profile'
  }
  return 'Back to Stats'
}
