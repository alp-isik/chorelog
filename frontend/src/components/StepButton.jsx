// An arrow that goes one step back or on: the days of the chart, the months of a calendar.
// off is aria-disabled: a disabled button would drop the focus at the last step.

export default function StepButton({ label, off, onStep, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={off}
      onClick={off ? undefined : onStep}
      className="button-icon size-[44px] border-transparent aria-disabled:cursor-default aria-disabled:opacity-30"
    >
      {children}
    </button>
  )
}
