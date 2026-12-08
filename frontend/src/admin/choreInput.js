// Checks for the admin forms, done in the browser before the API sees
// them: the API's own messages for these read like code.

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

// A message for the first problem, or null.
export function checkChore(values, hasOptions) {
  if (!values.name.trim()) {
    return 'Give the chore a name.'
  }
  if (!hasOptions && !isValidPoints(values.basePoints)) {
    return 'Points must be a whole number from 0.'
  }
  return null
}

// options: [{ label, points }] with points as text.
export function checkOptions(options) {
  if (options.length === 0) {
    return 'Add at least one option.'
  }
  for (const option of options) {
    if (!option.label.trim()) {
      return 'Every option needs a name.'
    }
    if (!isValidPoints(option.points)) {
      return 'Option points must be a whole number from 0.'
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
