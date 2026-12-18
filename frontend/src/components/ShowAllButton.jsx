// The button beside the heading of a long list that starts with only its
// first rows: "Show all 12", then "Show fewer".

export default function ShowAllButton({ count, open, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="button-outline shrink-0"
    >
      {open ? 'Show fewer' : `Show all ${count}`}
    </button>
  )
}
