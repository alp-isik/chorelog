// A pick from the phone's own list, which lies over the words of the pick, so the arrow
// stands right after them: the periods, and the month on Stats.

import { FoldIcon } from './icons'
import PhoneList from './PhoneList'

// label: what the choice is for, for screen readers. choices: [[value, words]].
// children: the words on the page. selectRef: for a part that moves the focus to the list.
export default function WordSelect({
  label,
  choices,
  value,
  onPick,
  selectRef,
  className,
  children,
}) {
  return (
    <span
      className={`relative flex min-h-11 min-w-0 items-center gap-1 rounded-lg font-bold has-focus-visible:outline-3 has-focus-visible:outline-marker ${className}`}
    >
      <span aria-hidden="true">{children}</span>
      <FoldIcon open={false} />
      <PhoneList ref={selectRef} label={label} choices={choices} value={value} onPick={onPick} />
    </span>
  )
}
