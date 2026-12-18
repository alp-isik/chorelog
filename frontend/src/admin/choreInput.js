// Checks for the admin forms, done in the browser, so the answer comes at
// once. The API checks every value again.

// The most points a chore or an option can be worth, like the API.
export const MAX_POINTS = 100

export const MAX_CHORE_NAME = 255
export const MAX_OPTION_LABEL = 255
export const MAX_CATEGORY_NAME = 50

// Points come from a text field: a whole number from 0, as text.
function isValidPoints(text) {
  if (!/^\d+$/.test(String(text).trim())) {
    return false
  }
  if (Number(text) > MAX_POINTS) {
    return false
  }
  return true
}

// The form values of a chore when it is opened for editing.
export function choreValues(task) {
  return {
    name: task.name,
    categoryId: task.category ? String(task.category.id) : '',
    priority: task.priority,
    requiresComment: task.requiresComment,
    membersAddOptions: task.membersAddOptions,
    basePoints: String(task.basePoints),
  }
}

export const emptyChoreValues = {
  name: '',
  categoryId: '',
  priority: 'low',
  requiresComment: false,
  membersAddOptions: false,
  basePoints: '',
}

// The chore's own points count: a chore without options, or one with
// options where members add options at these points.
export function usesOwnPoints(values, hasOptions) {
  if (!hasOptions || values.membersAddOptions) {
    return true
  }
  return false
}

// The first problem as { text, field }, or null. field is 'name' or
// 'basePoints': the form field the problem is about. Every form keeps its
// error in this shape, with no field for an error that is about no one
// field, like one from the API.
export function checkChore(values, hasOptions) {
  if (!values.name.trim()) {
    return { field: 'name', text: 'Give the chore a name.' }
  }
  if (usesOwnPoints(values, hasOptions) && !isValidPoints(values.basePoints)) {
    return { field: 'basePoints', text: `Points must be a whole number from 0 to ${MAX_POINTS}.` }
  }
  return null
}

// One option, with its points as text. The first problem, or null. field
// is 'label' or 'points'.
export function checkOption(label, points) {
  if (!label.trim()) {
    return { field: 'label', text: 'Every option needs a name.' }
  }
  if (!isValidPoints(points)) {
    return {
      field: 'points',
      text: `Option points must be a whole number from 0 to ${MAX_POINTS}.`,
    }
  }
  return null
}

function isSameLabel(a, b) {
  if (a.trim() === '') {
    return false
  }
  if (a.trim().toLowerCase() === b.trim().toLowerCase()) {
    return true
  }
  return false
}

// Two options of one chore can't have the same name, like in the API.
// Names are compared trimmed and without case: "Push" and " push " are the
// same. otherOptions: [{ label, isActive }], isActive false for an archived
// one and left out for a new one. The problem, or null.
export function checkLabelIsFree(label, otherOptions) {
  const clash = otherOptions.find((option) => isSameLabel(label, option.label))
  if (!clash) {
    return null
  }
  if (clash.isActive === false) {
    return {
      field: 'label',
      text: `"${clash.label}" is an archived option of this chore. Bring it back instead.`,
    }
  }
  return {
    field: 'label',
    text: `Each option needs its own name. "${label.trim()}" is used twice.`,
  }
}

// options: [{ label, points }] with points as text, all new. The first
// problem, or null. optionIndex says which option it is about. Only a chore
// where members add options may start with none.
export function checkOptions(options, membersAddOptions) {
  if (options.length === 0 && !membersAddOptions) {
    return { text: 'Add at least one option.' }
  }
  for (const [index, option] of options.entries()) {
    const earlier = options.slice(0, index).map(({ label }) => ({ label }))
    const problem =
      checkOption(option.label, option.points) ?? checkLabelIsFree(option.label, earlier)
    if (problem) {
      return { ...problem, optionIndex: index }
    }
  }
  return null
}

// The fields both create and edit send. "No category" is null: the API
// refuses an empty text. A chore with options has no points of its own,
// unless members add options.
export function choreBody(values, hasOptions) {
  const body = {
    name: values.name.trim(),
    categoryId: values.categoryId === '' ? null : Number(values.categoryId),
    priority: values.priority,
    requiresComment: values.requiresComment,
  }
  if (hasOptions) {
    body.membersAddOptions = values.membersAddOptions
  }
  if (usesOwnPoints(values, hasOptions)) {
    body.basePoints = Number(values.basePoints)
  }
  return body
}
