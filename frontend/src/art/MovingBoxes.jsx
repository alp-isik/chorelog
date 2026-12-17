// The start page: moving boxes for a new home, and the cat that has already
// moved into the open one. A glint by day, the moon at night.

import { CatHead } from './Cat'
import './drawings.css'

export default function MovingBoxes() {
  return (
    <svg className="drawing moving-boxes" viewBox="0 0 170 120" aria-hidden="true">
      <path className="day-only" stroke="var(--glint)" d="M109 16l4-10M120 23l11-11M128 33l12-4" />
      <g className="night-only" stroke="var(--glint)" strokeWidth="2.6">
        <path
          fill="var(--glint)"
          stroke="none"
          d="M143 6c18-2 19 28 0 27q-8 0-12-7c16 4 21-13 12-20"
        />
        <path d="M117 12v9m-5-5h10M155 45v7m-4-4h8" />
      </g>

      <path
        opacity=".35"
        stroke="var(--paw)"
        strokeWidth="5"
        d="M10 112l29-6-11 9 35-8-16 9 39-7-15 8 43-10-17 9 33-8-11 7 39-7"
      />

      {/* The back and side flaps of the open box. */}
      <g strokeWidth="2.8">
        <path fill="var(--brown-dark)" d="M21 55L36 42l77-1 8 49-18 17Z" />
        <path fill="var(--brown)" d="M21 55L36 42 17 47 4 62ZM100 55l13-14 23 10-16 14Z" />
        <path fill="var(--brown-dark)" d="M21 55l15-13 77-1-13 14Z" />
      </g>

      <g transform="translate(66 36) rotate(-10) scale(.78) translate(-115 -99)">
        <CatHead />
      </g>

      <g strokeWidth="2.8">
        <path fill="var(--brown)" d="M21 55q41 2 79 0l3 54q-44 4-80 0Z" />
        <path fill="var(--brown)" d="M21 55q41 2 79 0l-5 19q-40 3-81-1Z" />

        {/* Both paws hang over the front flap. */}
        <path
          fill="var(--cream)"
          d="M33 57c1-12 16-12 17 0 1 13-19 13-17 0ZM79 57c-1-13 16-14 17-1 2 12-17 15-17 1Z"
        />
        <path strokeWidth="1.9" d="M38 65l1-5m4 6 1-5m41 5v-5m5 4v-5" />

        <path d="M34 101V85l-5 6m5-6 5 6m8 10V85l-5 6m5-6 5 6" />

        {/* A small box, taped shut. */}
        <path fill="var(--brown-dark)" d="M98 79l16-11 46 1-1 33-15 10Z" />
        <path fill="var(--brown)" d="M98 79l16-11 46 1-16 11ZM98 79l46 1v32q-22 2-45-1Z" />
        <path fill="var(--cream)" strokeWidth="2.1" d="M116 79l16-11 10 1-15 11v12l-5-3-5 3Z" />
        <path fill="var(--paw)" strokeWidth="2" d="M122 98c-6-7-14 1 0 9 13-8 6-16 0-9Z" />
      </g>
    </svg>
  )
}
