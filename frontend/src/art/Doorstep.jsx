// The login page: the cat sits by the front door and waits to be let in.
// The porch lamp is lit at night.

import { CatHead } from './Cat'
import './drawings.css'

const TAIL = 'M138 168C158 178 180 168 177 150C175 140 181 133 189 137'

export default function Doorstep() {
  return (
    <svg className="drawing page-art" viewBox="0 0 270 156" aria-hidden="true">
      <path className="day-only" stroke="var(--glint)" d="M47 50l-13-5M54 37L44 24M68 30l-2-15" />
      <g className="night-only" stroke="var(--glint)" strokeWidth="3">
        <path
          fill="var(--glint)"
          stroke="none"
          d="M48 12C21 12 23 49 51 43Q58 41 60 34C39 41 35 20 48 12"
        />
        <path d="M78 17v11m-6-6h12M19 60v8m-4-4h8M108 22l-7-5M105 33h-9" />
      </g>

      <path
        stroke="var(--grass)"
        strokeWidth="6"
        opacity=".35"
        d="M28 144l32-9-14 10 44-9-17 11 51-10-24 12 51-10-22 11 53-9-14 8 49-8-12 8 42-8"
      />
      <path stroke="var(--grass)" d="M17 138l-9-7m14 4-5-14" />

      {/* The arched door and its little woven mat. */}
      <path fill="var(--cream)" d="M141 139l-1-77C138-6 238-8 236 61L235 140Z" />
      <path fill="var(--blue)" d="M151 139l-1-77C149 7 228 6 226 61L225 139Z" />
      <path fill="var(--window)" d="M163 64C164 25 214 26 213 63Q189 66 163 64Z" />
      <path strokeWidth="2.7" d="M188 36v28M164 79q26-2 48 0l-1 46q-26 2-47 0Z" />
      <circle cx="159" cy="97" r="5" fill="var(--glint)" />
      <path fill="var(--paw)" d="M137 136q51-3 103 0l8 11q-62-2-119 1Z" />
      <path stroke="var(--cream)" strokeWidth="2.5" d="M151 141l-2 2m11-2-2 2m61-2 2 2m7-2 2 2" />
      <path stroke="var(--grass)" d="M242 128l3-10m3 13 11-15m-5 20 9-5" />

      {/* The porch lamp. */}
      <path stroke="var(--board-line)" d="M145 32q-2-18-16-14-6 2-5 9" />
      <path fill="var(--window)" d="M115 32l3 17q7 2 13 0l3-17Z" />
      <path fill="var(--grass)" d="M111 32q13-20 26 0Q124 34 111 32Z" />

      {/* The cat sits by the door, its head tilted towards it. */}
      <g transform="translate(82 75) scale(-.82 .82) translate(-115 -99)">
        <g strokeWidth="3.2">
          {/* The tail is its middle line, drawn fat in pencil and again in ginger. */}
          <path strokeWidth="18.4" d={TAIL} />
          <path stroke="var(--ginger)" strokeWidth="12" d={TAIL} />
          <path
            stroke="var(--stripe)"
            strokeWidth="5"
            strokeLinecap="butt"
            d="M163.7 164.1l5 10.8M171.2 156l11.4 3M174.8 134.2l8.6 8"
          />
          <path
            fill="var(--ginger)"
            d="M96 118C84 134 78 156 84 172C86 180 100 181 115 181S144 180 146 172C152 156 146 134 134 118Z"
          />
          <path
            fill="var(--cream)"
            stroke="none"
            d="M101 126C96 150 100 177 115 178S134 150 129 126Z"
          />
          <path
            fill="var(--stripe)"
            stroke="none"
            d="M82.3 147q9 0 13 3.5q-5 3.5-14 3.5ZM81.5 160q9 0 13 3.5q-5 3-12 3.5ZM147.7 147q-9 0-13 3.5q5 3.5 14 3.5ZM148.5 160q-9 0-13 3.5q5 3 12 3.5Z"
          />
          <path
            fill="var(--cream)"
            d="M104 163C96 163 93 170 95 175C97 181 113 181 114 175C115 169 111 163 104 163ZM126 163C119 163 115 169 116 175C117 181 133 181 135 175C137 170 134 163 126 163Z"
          />
          <path
            strokeWidth="2"
            d="M101.5 179q-1-3.5 1.5-5.5M107.5 179.5q-1-3.5 1.5-5.5M122.5 179.5q-1-3.5 1.5-5.5M128.5 179q-1-3.5 1.5-5.5"
          />
        </g>
        <g transform="rotate(-7 115 110)">
          <CatHead />
        </g>
      </g>
    </svg>
  )
}
