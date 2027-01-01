// One of a few big choices on a page, such as "Join with a code": what it is, who it is for, and an
// arrow. A tap opens its form.

import { useId } from 'react'
import { ForwardIcon } from './icons'

// text: who it is for. The name of the button is only the label.
export default function ChoiceCard({ label, text, onOpen }) {
  const labelId = useId()
  const textId = useId()

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-labelledby={labelId}
      aria-describedby={textId}
      className="card flex w-full items-center justify-between gap-3 text-left hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-marker active:bg-ink/10"
    >
      <span className="min-w-0 self-start break-words">
        <span id={labelId} className="block font-marker text-xl font-bold">
          {label}
        </span>
        <span id={textId} className="mt-1 block text-muted">
          {text}
        </span>
      </span>
      <ForwardIcon />
    </button>
  )
}
