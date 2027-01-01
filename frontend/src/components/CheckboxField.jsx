// A tick box with its words. describedBy, when given, is the id of a text about it.
// onChange gets true or false.

export default function CheckboxField({ ref, label, checked, onChange, describedBy }) {
  return (
    <label className="flex items-center gap-3 font-bold">
      <input
        ref={ref}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        aria-describedby={describedBy}
        className="size-5 shrink-0 accent-marker"
      />
      {label}
    </label>
  )
}
