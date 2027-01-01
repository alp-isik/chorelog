// Makes a new invite code: 8 characters that never spell a word.

const crypto = require('node:crypto')
const { CODE_LENGTH } = require('./limits')

// No vowels, no Y, and no digit that looks like one or like I (0, 1, 3, 4). A code is read out and
// written down, so also no letter that looks like a digit: B (8), G (6), S (5) and Z (2). An older
// code can have them.
const CODE_LETTERS = 'CDFHJKLMNPQRTVWX256789'

// Rude or hateful, also with no vowel. A new code with one in it is made again.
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

// randomIndex(n) gives a whole number from 0 to n - 1. The tests pass a fixed one.
function randomCode(randomIndex) {
  let code = ''
  for (let i = 0; i < CODE_LENGTH; i += 1) {
    code += CODE_LETTERS[randomIndex(CODE_LETTERS.length)]
  }
  return code
}

// A repeat is very rare. The unique index refuses it, and the error handler says to try again.
function newInviteCode(randomIndex = crypto.randomInt) {
  let code = randomCode(randomIndex)
  while (hasBannedWord(code)) {
    code = randomCode(randomIndex)
  }
  return code
}

module.exports = { CODE_LETTERS, hasBannedWord, newInviteCode }
