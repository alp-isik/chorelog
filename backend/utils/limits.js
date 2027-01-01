// How long the texts can be that a person types. The forms of the app stop at the same ones
// (frontend/src/api/limits.js), and a test there compares the two files.

module.exports = {
  MAX_USERNAME: 30,
  // Of a household, a category, a floor or a room.
  MAX_NAME: 50,
  MAX_CHORE_NAME: 255,
  MAX_OPTION_LABEL: 255,
  MAX_NOTE: 500,
  CODE_LENGTH: 8,
  MIN_PASSWORD: 8,
  // bcrypt reads only the first 72 bytes: a longer password would match every one that starts
  // with the same 72.
  MAX_PASSWORD_BYTES: 72,
}
