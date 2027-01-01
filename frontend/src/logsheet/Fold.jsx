// A row in the log sheet that opens and closes the part with the id in controls.

import { FoldIcon } from '../components/icons'

export default function Fold({ open, onToggle, controls, children }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls={controls}
      className="mb-1 flex min-h-12 w-full items-center justify-between gap-3 rounded-lg text-left font-bold focus-visible:outline-3 focus-visible:outline-marker"
    >
      {children}
      <FoldIcon open={open} />
    </button>
  )
}
