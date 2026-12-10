// Checks for the admin forms, done in the browser, so the answer comes at
// once. The API checks every value again.

const MAX_POINTS = 2147483647

export const MAX_CHORE_NAME = 255
export const MAX_OPTION_LABEL = 255
export const MAX_CATEGORY_NAME = 50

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

// The form values of a chore when it is opened for editing.
export function choreValues(task) {
  return {
    name: task.name,
    categoryId: task.category ? String(task.category.id) : '',
    priority: task.priority,
    requiresComment: task.requiresComment,
    basePoints: String(task.basePoints),
  }
}

export const emptyChoreValues = {
  name: '',
  categoryId: '',
  priority: 'low',
  requiresComment: false,
  basePoints: '',
}

// The first problem as { text, field }, or null. field is 'name' or
// 'basePoints': the form field the problem is about. Every form keeps its
// error in this shape, with no field for an error that is about no one
// field, like one from the API.
export function checkChore(values, hasOptions) {
  if (!values.name.trim()) {
    return { field: 'name', text: 'Give the chore a name.' }
  }
  if (!hasOptions && !isValidPoints(values.basePoints)) {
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

// options: [{ label, points }] with points as text. The first problem, or null.
export function checkOptions(options) {
  if (options.length === 0) {
    return { text: 'Add at least one option.' }
  }
  for (const option of options) {
    const problem = checkOption(option.label, option.points)
    if (problem) {
      return problem
    }
  }
  return null
}

// The fields both create and edit send. "No category" is null: the API
// refuses an empty text. A chore with options has no points of its own.
export function choreBody(values, hasOptions) {
  const body = {
    name: values.name.trim(),
    categoryId: values.categoryId === '' ? null : Number(values.categoryId),
    priority: values.priority,
    requiresComment: values.requiresComment,
  }
  if (!hasOptions) {
    body.basePoints = Number(values.basePoints)
  }
  return body
}
