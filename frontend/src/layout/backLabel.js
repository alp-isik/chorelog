// The words on the way back, for the address of the page before (state.back):
// "/", "/people", "/login?code=ABCD2345", "/history?person=2",
// "/history/how-often?period=month" or "/history/rooms/2?period=all".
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
  if (back === '/keep-trial') {
    return 'Back to Which household?'
  }
  if (back.startsWith('/register') || back.startsWith('/keep-trial')) {
    return 'Back to Make an account'
  }
  if (back.startsWith('/login')) {
    return 'Back to Log in'
  }
  if (back.startsWith('/history/how-often')) {
    return 'Back to How often'
  }
  if (back === '/history/rooms') {
    return 'Back to Rooms'
  }
  if (back.startsWith('/history/rooms/')) {
    return 'Back to the room'
  }
  return 'Back to History'
}
