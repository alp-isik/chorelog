// The names on the list of a chore, and the points as a person types them: their limits,
// and the checks in the browser, so the answer comes at once. The API checks them again.
// A problem is { field, text }, with field the one it is about.

// The most points a chore or an option can be worth, like the API.
const MAX_POINTS = 100

// Points come from a text field: a whole number from 0, as text.
export function isValidPoints(text) {
  if (!/^\d+$/.test(String(text).trim())) {
    return false
  }
  if (Number(text) > MAX_POINTS) {
    return false
  }
  return true
}

// What is wrong with the points, or null.
export function pointsProblem(text) {
  if (String(text).trim() === '') {
    return 'Type the points.'
  }
  if (!isValidPoints(text)) {
    return `Points must be a whole number from 0 to ${MAX_POINTS}.`
  }
  return null
}

// One name on a list, with its points as text. The first problem, or null. field
// is 'label' or 'points'.
export function checkOption(label, points) {
  if (!label.trim()) {
    return { field: 'label', text: 'Each one on the list needs a name.' }
  }
  const text = pointsProblem(points)
  return text && { field: 'points', text }
}

// Names are compared trimmed and without case: "Push" and " push " are the
// same.
export function isSameLabel(a, b) {
  if (a.trim() === '') {
    return false
  }
  if (a.trim().toLowerCase() === b.trim().toLowerCase()) {
    return true
  }
  return false
}

// Two options of one chore can't have the same name, like in the API.
// otherOptions: [{ label, isActive }], isActive false for an archived one and
// left out for a new one. The problem, or null.
export function checkLabelIsFree(label, otherOptions) {
  const clash = otherOptions.find((option) => isSameLabel(label, option.label))
  if (!clash) {
    return null
  }
  if (clash.isActive === false) {
    return {
      field: 'label',
      text: `"${clash.label}" was removed from this list. Add it again to get it back.`,
    }
  }
  return {
    field: 'label',
    text: `"${label.trim()}" is on the list already.`,
  }
}
