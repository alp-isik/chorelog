// The podium at the top of the Household page, with the puppy next to it:
// sitting by day, asleep at night (painted pictures). One step for each of
// the top 3 with points, with that person's initial, so 1, 2 or 3 steps and
// no empty ones. Each place has its color: 1st gold, 2nd silver, 3rd bronze.
// People with the same points share a place, so their steps are the same
// height and color. The points list under it has the same badge before each
// of their names (PlaceBadge) and says the place in words, so the drawing is
// hidden from screen readers.
//
// The drawing always has the room of 3 steps and the puppy, with the steps
// and the puppy in the middle, so it keeps one size and the page does not
// jump when the number of steps changes.

import './drawings.css'
import PageArt from './PageArt'
import { podiumPeople } from './podiumPeople'

const GROUND = 150
const HEIGHT = 164
const DEPTH = 8
// The top of a step for each place.
const STEP_TOPS = { 1: 64, 2: 92, 3: 110 }
const WIDE_STEP = 88
const STEP = 76
// The puppy's height, and the widest of its two pictures (asleep), at this height.
const PUPPY_HEIGHT = 128
const PUPPY_WIDTH = 130
// Between the side of the last step and the puppy.
const GAP = 6
// Room at the sides for the grass and the ground line.
const EDGE = 22
const WIDTH = EDGE + WIDE_STEP + 2 * STEP + DEPTH + GAP + PUPPY_WIDTH + EDGE

function Step({ left, right, place, label }) {
  const top = STEP_TOPS[place]
  const back = top - DEPTH
  return (
    <g className={`place-step place-${place}`}>
      <path
        fill="var(--place-top)"
        d={`M${left} ${top}L${left + DEPTH} ${back}H${right + DEPTH}L${right} ${top}Z`}
      />
      <path
        fill="var(--place-side)"
        d={`M${right} ${top}L${right + DEPTH} ${back}V${GROUND - DEPTH}L${right} ${GROUND}Z`}
      />
      <path
        fill="var(--place)"
        d={`M${left} ${top}Q${(left + right) / 2} ${top + 1.5} ${right} ${top}V${GROUND}Q${(left + right) / 2} ${GROUND + 1.5} ${left} ${GROUND}Z`}
      />
      <text
        x={(left + right) / 2}
        y={(top + GROUND) / 2 + 11}
        fontSize={label.length > 1 ? 26 : 32}
        textAnchor="middle"
      >
        {label}
      </text>
    </g>
  )
}

// The steps side by side, each with its edges, and where the puppy starts.
// The steps and the puppy stand in the middle of the drawing.
function placeScene(people) {
  const widths = people.map((person) => (person.place === 1 ? WIDE_STEP : STEP))
  const stepsWidth = widths.reduce((sum, width) => sum + width, 0)
  const sceneWidth = people.length > 0 ? stepsWidth + DEPTH + GAP + PUPPY_WIDTH : PUPPY_WIDTH
  const start = (WIDTH - sceneWidth) / 2
  let left = start
  const steps = people.map((person, index) => {
    const step = { ...person, left, right: left + widths[index] }
    left = step.right
    return step
  })
  const puppyLeft = people.length > 0 ? left + DEPTH + GAP : left
  return { steps, start, puppyLeft }
}

// A glint over the winner by day, two stars at night.
function Glint({ steps }) {
  const winner = steps.find((step) => step.place === 1)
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

export default function Podium({ members }) {
  const people = podiumPeople(members)
  const { steps, start, puppyLeft } = placeScene(people)
  const end = puppyLeft + PUPPY_WIDTH
  // The puppy's place, in parts of the drawing, so it scales with it.
  const puppyPlace = {
    left: `${(puppyLeft / WIDTH) * 100}%`,
    bottom: `${((HEIGHT - GROUND) / HEIGHT) * 100}%`,
    height: `${(PUPPY_HEIGHT / HEIGHT) * 100}%`,
  }

  return (
    <div className="podium">
      <svg className="drawing" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
        {steps.length > 0 && <Glint steps={steps} />}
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
        {steps.map((step) => (
          <Step
            key={step.id}
            left={step.left}
            right={step.right}
            place={step.place}
            label={step.label}
          />
        ))}
      </svg>
      <div className="podium-puppy" style={puppyPlace}>
        <PageArt name="puppy-sit-day" className="day-only" lazy />
        <PageArt name="puppy-sleep-night" className="night-only" lazy />
      </div>
    </div>
  )
}
