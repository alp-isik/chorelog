// A prize: a rosette with two ribbon tails and the number of days on it. Won, it
// has its colors. The next one is a clear outline, the ones after it are dashed.

import './drawings.css'

const PETALS = 14
const MIDDLE = { x: 30, y: 28 }
const RADIUS = 24

// The round edge: a small arc from each petal to the next, starting at the top.
function petalEdge() {
  let path = ''
  for (let i = 0; i <= PETALS; i += 1) {
    const angle = (i / PETALS) * Math.PI * 2 - Math.PI / 2
    const x = (MIDDLE.x + Math.cos(angle) * RADIUS).toFixed(1)
    const y = (MIDDLE.y + Math.sin(angle) * RADIUS).toFixed(1)
    path += i === 0 ? `M${x} ${y}` : `A4.6 4.6 0 0 1 ${x} ${y}`
  }
  return `${path}Z`
}

const EDGE = petalEdge()

// state: 'won', 'next' or 'ahead'.
export default function Rosette({ days, state }) {
  return (
    <svg viewBox="-1 -2 62 82" aria-hidden="true" className="drawing rosette" data-state={state}>
      <path className="tail-left" d="M20 42L12 76L19 70L25 77L30 46Z" />
      <path className="tail-right" d="M40 42L48 76L41 70L35 77L30 46Z" />
      <path className="petals" d={EDGE} />
      <circle className="middle" cx={MIDDLE.x} cy={MIDDLE.y} r="16.5" />
      <text x={MIDDLE.x} y={MIDDLE.y + 1} fontSize={days > 99 ? 14 : 20}>
        {days}
      </text>
    </svg>
  )
}
