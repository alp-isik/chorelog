// The Manage page: an open toolbox, with the hammer, screwdriver and wrench
// to fix the chore list, and a tape measure on the floor.

import { PawPrints } from './Cat'
import './drawings.css'

export default function Toolbox() {
  return (
    <svg className="drawing page-art" viewBox="0 0 290 124" aria-hidden="true">
      <path
        stroke="var(--grass)"
        strokeWidth="6"
        opacity=".4"
        d="M30 116l26-8-11 10 43-9-17 10 45-8-16 9 37-9-12 8 41-8-14 9 38-8-15 8 34-7"
      />
      <path stroke="var(--grass)" d="M24 108l6 6M34 96l4 15 7-12M262 112l5-9M271 113l6-5" />
      <g transform="translate(234 74) scale(.8)">
        <PawPrints />
      </g>
      {/* The tools, behind the front of the box. */}
      <g transform="translate(116 74) rotate(-22)">
        <path fill="var(--brown)" d="M-4 0V-50Q0 -52 4 -50V0Z" />
        <path fill="var(--smoke)" d="M-15 -64Q0 -65 14 -64V-50Q0 -49 -15 -50Z" />
      </g>
      <g transform="translate(146 72) rotate(6)">
        <path fill="var(--smoke)" d="M-2.5 -24V-50H2.5V-24Z" />
        <path fill="var(--glint)" d="M-6 0V-24Q0 -28 6 -24V0Z" />
        <path strokeWidth="2.4" d="M-2 -6v-12M2 -6v-12" />
      </g>
      <g transform="translate(176 74) rotate(20)">
        <path
          fill="var(--smoke)"
          d="M-3.5 4V-38Q-11 -42 -10 -52Q-8 -59 -2 -62V-51H2V-62Q8 -59 10 -52Q11 -42 3.5 -38V4Z"
        />
      </g>
      {/* The box. */}
      <path fill="var(--smoke)" d="M124 62V44Q150 38 176 44V62H170V49Q150 45 130 49V62Z" />
      <path fill="var(--paw)" d="M96 62Q150 60 204 62L200 108Q150 110 100 108Z" />
      <path fill="var(--stripe)" d="M96 62Q150 60 204 62L203 72Q150 70 97 72Z" />
      <path fill="var(--glint)" d="M143 78h14v10h-14Z" />
      <path strokeWidth="2.6" d="M147 83h6" />
      {/* The tape measure. */}
      <path fill="var(--cream)" d="M74 104L38 105Q36 110 38 112L74 112Z" />
      <path strokeWidth="2" d="M44 106v3M50 106v3M56 106v3M62 106v3M68 106v3" />
      <circle cx="74" cy="100" r="13" fill="var(--glint)" />
      <circle cx="74" cy="100" r="4" fill="var(--cream)" strokeWidth="2.6" />
    </svg>
  )
}
