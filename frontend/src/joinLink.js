// The join link: the join page with an invite code in its address
// (/start?code=ABCD2345). "Share invite" on the Household page sends it. The
// code stays in the address through login and register, so the join page can
// put it in its field. It is only text there: the person still taps "Join".

const JOIN_PATH = '/start'

// A typed, pasted or linked code: capitals, no spaces around it.
export function tidyCode(text) {
  return text.toUpperCase().trim()
}

export function joinPath(code) {
  return `${JOIN_PATH}?code=${encodeURIComponent(code)}`
}

// The code in the query of an address ("?code=ABCD2345"), or '' when it has none.
export function codeInSearch(search) {
  return tidyCode(new URLSearchParams(search).get('code') ?? '')
}

// The path of another page, with the code of this address kept.
export function keepCode(pathname, search) {
  const code = codeInSearch(search)
  if (!code) {
    return pathname
  }
  return `${pathname}?code=${encodeURIComponent(code)}`
}
