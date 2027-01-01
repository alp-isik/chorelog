// Cleans and checks a name that a person typed: of a household, a person, a chore, a
// category, or on a list. Letters of every language, emoji and flags are fine.

const LINE_BREAKS = /[\t\n\v\f\r\u2028\u2029]+/g
// What nobody can see, but what can turn the text around or make two names look the same:
// control characters, the marks for the direction of a text, spaces with no width, and half
// of an emoji. The two joiners (U+200C and U+200D) stay: Persian and the emoji of a family
// need them.
const HIDDEN = /[\p{Cc}\p{Cs}\u00AD\u061C\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/gu
// Joiners, fillers and an empty Braille letter: they may be in a name, but show nothing.
const SHOWS_NOTHING = /[\p{Default_Ignorable_Code_Point}\u2800]/gu
const VISIBLE = /[\p{L}\p{N}\p{P}\p{S}]/u

// Anything that is not text comes back as it is: checkName refuses it.
function cleanName(value) {
  if (typeof value !== 'string') {
    return value
  }
  return value.replace(LINE_BREAKS, ' ').replace(HIDDEN, '').trim()
}

// Throws an Error when a cleaned name is wrong. label: how the text calls the name.
function checkName(name, label, maxLength) {
  if (typeof name !== 'string') {
    throw new Error(`${label} must be text.`)
  }
  if (name === '') {
    throw new Error(`${label} can't be blank.`)
  }
  if (!VISIBLE.test(name.replace(SHOWS_NOTHING, ''))) {
    throw new Error(`${label} needs a character that people can see.`)
  }
  if (name.length > maxLength) {
    throw new Error(`${label} can be at most ${maxLength} characters.`)
  }
}

module.exports = { cleanName, checkName }
