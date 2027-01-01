// "Cancel" beside a button that saves or deletes. While that runs, a tap does nothing: the late
// answer would close the form that is open by then. aria-disabled, as a disabled button would drop
// the focus.

export default function CancelButton({ onCancel, saving }) {
  function handleClick() {
    if (saving) {
      return
    }
    onCancel()
  }

  return (
    <button type="button" onClick={handleClick} aria-disabled={saving} className="button-outline">
      Cancel
    </button>
  )
}
