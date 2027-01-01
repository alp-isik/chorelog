// The join link: the join page with an invite code in its address (/start?code=ABCD2345). The code
// stays in the address through login and register, so the join page can put it in its field. It is
// only text there: the person still taps "Join".

import { CODE_LENGTH } from '../api/limits'
import { actionError } from '../api/useActionError'

const JOIN_PATH = '/start'

// A typed, pasted or linked code: capitals, no spaces and no dashes. People write a code down in
// two halves ("ABCD-2345").
export function tidyCode(text) {
  return text.toUpperCase().replace(/[\s\p{Dash}]/gu, '')
}

// The wrong field of a form with a code (Form.jsx), or null.
export function checkCode(code) {
  if (code.length !== CODE_LENGTH) {
    return { field: 'code', text: `The code has ${CODE_LENGTH} letters and digits.` }
  }
  return null
}

// 404: no household has this code.
export function codeProblem(error) {
  return error.status === 404 ? { field: 'code', text: error.message } : actionError(error)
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
