// The phone's own list to pick from (a select). It has no look of its own: it lies over what
// its parent shows, the words of the pick (WordSelect) or an icon. The parent is relative.

// label: what the choice is for, for screen readers. choices: [[value, words]].
export default function PhoneList({ ref, label, title, choices, value, onPick }) {
  return (
    // The open list takes its colors from the select. Without them it has the
    // dark text of the points note on the dark list of dark mode.
    <select
      ref={ref}
      aria-label={label}
      title={title}
      value={value}
      onChange={(event) => onPick(event.target.value)}
      className="absolute inset-0 w-full cursor-pointer bg-paper text-base text-ink opacity-0"
    >
      {choices.map(([choice, words]) => (
        <option key={choice} value={choice}>
          {words}
        </option>
      ))}
    </select>
  )
}
