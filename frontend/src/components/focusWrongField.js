// Moves the focus to the first field in a part of the page that is marked as wrong, if there
// is one. A screen reader then reads the field with its error.
export function focusWrongField(part) {
  part?.querySelector('[aria-invalid="true"]')?.focus()
}
