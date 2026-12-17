// The podium at the top of the Household page: the top 3 of the picked
// period, with each person's initial on their step and the cat asleep on
// the top step (a painted picture over the drawing). Only people with
// points stand on it. People with the same points share a place, so their
// steps are the same height. The list under it says the same in words, so
// the drawing is hidden from screen readers.

import './drawings.css'
import PageArt from './PageArt'
import PawPrints from './PawPrints'
import { podiumPeople } from './podiumPeople'

const GROUND = 150
const DEPTH = 8
// The top of a step for each place.
const STEP_TOPS = { 1: 64, 2: 92, 3: 110 }
// Left to right: 2nd, 1st, 3rd. index: the person's spot in the list.
const SLOTS = [
  { index: 1, left: 30, right: 106 },
  { index: 0, left: 106, right: 194 },
  { index: 2, left: 194, right: 270 },
]

function Step({ left, right, top, label }) {
  const back = top - DEPTH
  return (
    <g>
      <path
        fill="var(--block-top)"
        d={`M${left} ${top}L${left + DEPTH} ${back}H${right + DEPTH}L${right} ${top}Z`}
      />
      <path
        fill="var(--block-side)"
        d={`M${right} ${top}L${right + DEPTH} ${back}V${GROUND - DEPTH}L${right} ${GROUND}Z`}
      />
      <path
        fill="var(--block)"
        d={`M${left} ${top}Q${(left + right) / 2} ${top + 1.5} ${right} ${top}V${GROUND}Q${(left + right) / 2} ${GROUND + 1.5} ${left} ${GROUND}Z`}
      />
      {label && (
        <text
          x={(left + right) / 2}
          y={(top + GROUND) / 2 + 11}
          fontSize={label.length > 1 ? 26 : 32}
          textAnchor="middle"
        >
          {label}
        </text>
      )}
    </g>
  )
}

export default function Podium({ members }) {
  const people = podiumPeople(members)

  return (
    <div className="podium">
      <svg className="drawing" viewBox="0 0 316 164" aria-hidden="true">
        <g className="day-only" stroke="var(--glint)" strokeWidth="4">
          <path d="M84 40l-11-7M96 24l-6-11M116 17l-1-12" />
        </g>
        <g className="night-only">
          <path
            fill="var(--glint)"
            stroke="none"
            d="M48 14C29 10 26 42 48 41Q53 40 55 34C40 38 37 21 48 14"
          />
          <path stroke="var(--glint)" strokeWidth="3" d="M230 22v11M224 27h12M262 52v9M257 56h10" />
        </g>
        <path
          stroke="var(--paw)"
          strokeWidth="5"
          opacity=".35"
          d="M24 157l30-6-13 7 38-6-15 7 52-6-26 7 47-6-19 7 54-7-24 7 48-6"
        />
        <path stroke="var(--grass)" d="M10 150l7 6M17 138l5 17M27 153l6-9" />
        {SLOTS.map(({ index, left, right }) => {
          const person = people[index]
          const place = person ? person.place : index + 1
          return (
            <Step
              key={index}
              left={left}
              right={right}
              top={STEP_TOPS[place]}
              label={person?.label}
            />
          )
        })}
        <g transform="translate(290 124) scale(.5)">
          <PawPrints />
        </g>
      </svg>
      <PageArt name="podium-cat" className="podium-cat" />
    </div>
  )
}
