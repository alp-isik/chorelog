// How often something was done: "15×" on screen, like every count in the app, and
// "15 times" for a screen reader.

import { timesText } from './words'

export default function CountText({ times, className }) {
  return (
    <span className={className}>
      <span aria-hidden="true">{times}×</span>
      <span className="sr-only">{timesText(times)}</span>
    </span>
  )
}
