// A small hand-drawn chore chart for the login and register pages.
// The lines wobble on purpose, so it looks drawn with a marker.

// tickDelay: when the tick starts to draw, in seconds. null: not done yet.
const rows = [
  { name: 'Dishes', y: 40, tickDelay: 0.3 },
  { name: 'Walk the dog', y: 82, tickDelay: 0.75 },
  { name: 'Take out bins', y: 124, tickDelay: null },
]

export default function ChoreChart() {
  return (
    <svg
      viewBox="0 0 280 156"
      role="img"
      aria-label="A chore chart. Dishes and Walk the dog are ticked off. Take out bins is not done yet."
      className="w-full max-w-xs font-marker"
    >
      <path
        d="M8 10 C 90 6, 190 12, 272 8 C 274 60, 270 110, 273 148 C 190 151, 90 146, 7 149 C 9 100, 5 60, 8 10 Z"
        fill="white"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M20 62 C 100 60, 180 64, 258 61"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="2"
      />
      <path
        d="M20 104 C 100 106, 180 102, 258 105"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="2"
      />

      {rows.map((row) => {
        const top = row.y - 11

        return (
          <g key={row.name}>
            <path
              d={`M24 ${top + 1} L46 ${top} L47 ${top + 22} L25 ${top + 23} Z`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {row.tickDelay !== null && (
              <path
                d={`M28 ${row.y} L34 ${row.y + 7} L45 ${row.y - 9}`}
                className="tick-draw text-tick"
                style={{ animationDelay: `${row.tickDelay}s` }}
                fill="none"
                stroke="currentColor"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            <text x="60" y={row.y + 7} fontSize="20" fill="currentColor">
              {row.name}
            </text>
          </g>
        )
      })}

      <g transform="rotate(6 229 40)">
        <rect
          x="196"
          y="18"
          width="66"
          height="44"
          rx="2"
          className="text-sticky"
          fill="currentColor"
        />
        <text x="229" y="46" fontSize="17" textAnchor="middle" fill="currentColor">
          +6 pts
        </text>
      </g>
    </svg>
  )
}
