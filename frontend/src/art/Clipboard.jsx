// The new and edit chore pages: a clipboard with a chore list, two ticked
// and one being written with the pencil.

import { PawPrints } from './Cat'
import './drawings.css'

export default function Clipboard() {
  return (
    <svg className="drawing page-art" viewBox="0 0 280 124" aria-hidden="true">
      <g transform="translate(46 66) scale(-.8 .8)">
        <PawPrints />
      </g>
      <path
        stroke="var(--grass)"
        strokeWidth="6"
        opacity=".4"
        d="M70 118l26-6-11 8 43-7-17 8 45-7-16 7 37-7-12 6 41-6-14 7 30-6"
      />
      <g transform="rotate(-4 140 66)">
        <path fill="var(--brown)" d="M98 20Q140 18 182 20L186 116Q142 118 96 116Z" />
        <path fill="var(--cream)" d="M106 31Q140 29 175 31L177 108Q142 110 105 108Z" />
        <path fill="var(--smoke)" d="M131 15Q131 5 140 5Q149 5 149 15Z" />
        <path fill="var(--smoke)" d="M122 15Q140 11 158 15L160 31H120Z" />
        <path strokeWidth="2.6" d="M132 20h16" />
        <path strokeWidth="2.6" d="M115 44h10v10h-10ZM115 64h10v10h-10ZM115 84h10v10h-10Z" />
        <path stroke="var(--grass)" strokeWidth="3.6" d="M116 47l4 5 8-10M116 67l4 5 8-10" />
        <path stroke="var(--smoke)" strokeWidth="2.6" d="M132 49q16-1 32 0M132 69q14 1 28 0" />
        <path strokeWidth="2.4" d="M132 90q3-6 6-1t6 0 6-1 4 1" />
      </g>
      <path
        stroke="var(--glint)"
        strokeWidth="3"
        d="M204 26Q205 38 214 38Q205 38 204 50Q204 38 194 38Q203 38 204 26Z"
      />
      {/* The pencil, its tip at the end of the line being written. */}
      <g transform="translate(157 89) rotate(-38)">
        <path fill="var(--glint)" d="M14 -6Q40 -7 66 -6V6Q40 7 14 6Z" />
        <path fill="var(--paw)" d="M66 -6H77Q81 0 77 6H66Z" />
        <path fill="var(--cream)" d="M1 0L14 -6V6Z" />
        <path fill="var(--pencil)" strokeWidth="2" d="M1 0L5.5 -2V2Z" />
        <path strokeWidth="2.4" d="M14 0H66M70 -6v12" />
      </g>
    </svg>
  )
}
