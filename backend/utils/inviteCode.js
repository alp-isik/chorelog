// Makes a new invite code: 8 characters that never spell a word.

const crypto = require('crypto')

// Consonants and the digits that do not look like a vowel or I (no 0, 1, 3,
// 4), so a code can't spell a word, and a code read aloud or from a screen
// is not mistyped. No Y: it can stand in for a vowel.
const CODE_LETTERS = 'BCDFGHJKLMNPQRSTVWXZ256789'
const CODE_LENGTH = 8

// Rude or hateful strings that need no vowel. A new code with one in it is
// made again. Keep it short: each one only costs a new try.
const BANNED_WORDS = [
  'CNT',
  'DCK',
  'FCK',
  'FGT',
  'FK',
  'KKK',
  'NGG',
  'NGR',
  'PRN',
  'SHT',
  'STFU',
  'SX',
  'TWT',
  'WTF',
]

// Digits read as letters, so 5HT and 5X count as SHT and SX.
const DIGITS_AS_LETTERS = { 5: 'S', 6: 'G', 7: 'T', 8: 'B', 9: 'G' }

function hasBannedWord(code) {
  const asLetters = code.replace(/[5-9]/g, (digit) => DIGITS_AS_LETTERS[digit])
  return BANNED_WORDS.some((word) => asLetters.includes(word))
}

// randomIndex(n) gives a whole number from 0 to n - 1. Tests can pass a
// fixed one.
function randomCode(randomIndex) {
  let code = ''
  for (let i = 0; i < CODE_LENGTH; i += 1) {
    code += CODE_LETTERS[randomIndex(CODE_LETTERS.length)]
  }
  return code
}

// 26^8 codes, so a repeat is very rare. If it happens, the unique index
// refuses the save and the error handler asks the user to try again.
function newInviteCode(randomIndex = crypto.randomInt) {
  let code = randomCode(randomIndex)
  while (hasBannedWord(code)) {
    code = randomCode(randomIndex)
  }
  return code
}

module.exports = { CODE_LETTERS, hasBannedWord, newInviteCode }
