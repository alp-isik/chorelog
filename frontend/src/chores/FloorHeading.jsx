// The name of a floor on a line of ink, over its rooms: in the list to log from and in edit mode.

// children: a button at the end of the line, which adds no height.
export default function FloorHeading({ name, children }) {
  return (
    // The steam over the cup of the kitchen ends under the line. The size has a limit, so "Downstairs"
    // fits a small phone with large text.
    <div className="pb-1">
      <div className="relative flex items-end gap-2 border-b-3 border-ink pb-1">
        <h2 className="min-w-0 flex-1 font-marker text-[min(1.875rem,12.5vw)]/[1.2] font-bold break-words">
          {name}
        </h2>
        {children}
      </div>
    </div>
  )
}
