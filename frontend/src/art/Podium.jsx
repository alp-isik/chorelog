// The podium next to the "Points" heading of the Points page. One step for
// each person on the first 3 places with points, in that person's color and with
// their letters (markOf.js), so no empty steps. The height is the place: people with
// the same points share it. After a tie there can be more than 3: then all are
// narrower. The points list under it has the same color and letters before each name
// and says the place in words, so the drawing is hidden from screen readers.
//
// The drawing always has the room of 3 steps, with the steps at its right
// side, so it keeps one size and the page does not jump when the number of
// steps changes. With no one on it, it draws nothing and keeps its room.
// drawings.css moves it down by the ground line under the steps, so the steps
// stand on the heading's baseline.

import { markOf } from '../people/markOf'
import './drawings.css'
import { podiumPeople } from './podiumPeople'

const GROUND = 150
const DEPTH = 8
// The top of a step for each place.
const STEP_TOPS = { 1: 64, 2: 92, 3: 110 }
const WIDE_STEP = 88
const STEP = 76
// The drawing's top: just over the glint, which reaches up to 20.
const TOP = 16
// Room at the left for the grass, and at the right for the side of the last step.
const LEFT_EDGE = 22
const RIGHT_EDGE = DEPTH + 6
const WIDTH = LEFT_EDGE + WIDE_STEP + 2 * STEP + RIGHT_EDGE
// The ground line hangs a little under the steps. drawings.css uses this 10
// of the 144 units of height.
const BOTTOM = GROUND + 10

function Step({ person, left, right, members }) {
  const { letters, text } = markOf(person, members)
  const fontSize = (Array.from(letters).length > 1 ? 26 : 32) * Math.min(1, (right - left) / STEP)
  const top = STEP_TOPS[person.place]
  const back = top - DEPTH
  return (
    <g className={`step ${text}`} style={{ '--step': `var(--color-person-${person.color})` }}>
      <path
        fill="var(--step-top)"
        d={`M${left} ${top}L${left + DEPTH} ${back}H${right + DEPTH}L${right} ${top}Z`}
      />
      <path
        fill="var(--step-side)"
        d={`M${right} ${top}L${right + DEPTH} ${back}V${GROUND - DEPTH}L${right} ${GROUND}Z`}
      />
      <path
        fill="var(--step)"
        d={`M${left} ${top}Q${(left + right) / 2} ${top + 1.5} ${right} ${top}V${GROUND}Q${(left + right) / 2} ${GROUND + 1.5} ${left} ${GROUND}Z`}
      />
      <text
        x={(left + right) / 2}
        y={(top + GROUND) / 2 + fontSize * 0.35}
        fontSize={fontSize}
        textAnchor="middle"
      >
        {letters}
      </text>
    </g>
  )
}

// The steps side by side, each with its edges, ending at the right side of
// the drawing.
function placeSteps(people) {
  const room = WIDTH - LEFT_EDGE - RIGHT_EDGE
  const fullWidths = people.map((person) => (person.place === 1 ? WIDE_STEP : STEP))
  const fullWidth = fullWidths.reduce((sum, width) => sum + width, 0)
  const scale = people.length > 3 ? room / fullWidth : 1
  const widths = fullWidths.map((width) => width * scale)
  const stepsWidth = fullWidth * scale
  let left = WIDTH - RIGHT_EDGE - stepsWidth
  return people.map((person, index) => {
    const step = { person, left, right: left + widths[index] }
    left = step.right
    return step
  })
}

// A glint over the winner by day, two stars at night.
function Glint({ steps }) {
  const winner = steps.find((step) => step.person.place === 1)
  const middle = (winner.left + winner.right) / 2
  return (
    <g transform={`translate(${middle} ${STEP_TOPS[1] - 14})`}>
      <path
        className="day-only"
        stroke="var(--glint)"
        strokeWidth="4"
        d="M-22-8l-9-6M-8-20l-4-10M10-20l4-10M24-8l9-6"
      />
      <path
        className="night-only"
        stroke="var(--glint)"
        strokeWidth="3"
        d="M-26-24v10M-31-19h10M22-30v8M18-26h8"
      />
    </g>
  )
}

// The ground line and a tuft of grass under the steps.
function Ground({ steps }) {
  const start = steps[0].left
  const end = steps[steps.length - 1].right + DEPTH + 4
  return (
    <>
      <path
        stroke="var(--paw)"
        strokeWidth="5"
        opacity=".35"
        d={`M${start - 4} ${GROUND + 7}q${(end - start) / 4} -4 ${(end - start) / 2} 0t${(end - start) / 2} 0`}
      />
      <path
        stroke="var(--grass)"
        transform={`translate(${start - 20} 0)`}
        d="M6 150l7 6M13 138l5 17M23 153l6-9"
      />
    </>
  )
}

export default function Podium({ members }) {
  const steps = placeSteps(podiumPeople(members))

  return (
    <div className="podium">
      <svg className="drawing" viewBox={`0 ${TOP} ${WIDTH} ${BOTTOM - TOP}`} aria-hidden="true">
        {steps.length > 0 && (
          <>
            <Glint steps={steps} />
            <Ground steps={steps} />
          </>
        )}
        {steps.map((step) => (
          <Step
            key={step.person.id}
            person={step.person}
            left={step.left}
            right={step.right}
            members={members}
          />
        ))}
      </svg>
    </div>
  )
}
