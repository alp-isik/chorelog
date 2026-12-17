// The login page: the cat sits on the doorstep and looks up at the door,
// waiting to be let in. The porch lamp is lit at night.

import { PawPrints } from './Cat'
import './drawings.css'

function WaitingCat() {
  return (
    <g transform="translate(-14 0)">
      <path
        fill="var(--ginger)"
        d="M136 138C156 141 167 131 161 119Q156 112 152 118Q157 130 137 131Z"
      />
      <path stroke="var(--stripe)" strokeWidth="4" d="M159 129l-7-2M152 136l-3-6" />
      <path
        fill="var(--ginger)"
        d="M98 142C91 128 96 112 108 105Q118 101 128 105C141 112 145 128 138 142Q118 146 98 142Z"
      />
      <path
        stroke="var(--stripe)"
        strokeWidth="4.5"
        d="M97 128l9 1M100 118l8 1M139 128l-9 1M136 118l-8 1M118 109v6"
      />
      <path fill="var(--cream)" d="M103 143q1-7 8-7t8 7M119 143q1-7 8-7t8 7" />
      {/* The head turns up to the door handle. */}
      <g transform="rotate(14 118 100)">
        <path fill="var(--ginger)" d="M104 90L103 72L116 83ZM121 83L133 71L133 90Z" />
        <path
          fill="var(--ginger)"
          d="M102 95C101 84 109 79 118 79C128 79 135 84 134 95C133 104 126 108 118 108C110 108 103 104 102 95Z"
        />
        <path stroke="var(--stripe)" strokeWidth="4" d="M112 83l2 6M118 81v7M124 83l-2 6" />
      </g>
    </g>
  )
}

export default function Doorstep() {
  return (
    <svg className="drawing page-art" viewBox="0 0 270 156" aria-hidden="true">
      <g className="day-only" stroke="var(--glint)" strokeWidth="4">
        <path d="M22 42l9 3M26 24l8 8M42 13l3 11" />
      </g>
      <g className="night-only">
        <path
          fill="var(--glint)"
          stroke="none"
          d="M40 12C22 9 19 39 40 38Q45 37 47 32C33 35 30 19 40 12"
        />
        <path stroke="var(--glint)" strokeWidth="3" d="M72 16v10M67 21h10M18 58v8M14 62h8" />
        <path stroke="var(--glint)" strokeWidth="3" d="M126 56h-8M128 44l-6-5M128 68l-6 5" />
      </g>
      <path
        stroke="var(--paw)"
        strokeWidth="5"
        opacity=".35"
        d="M26 148l26-5-11 6 36-5-15 6 44-5-21 6 40-5"
      />
      <g transform="translate(34 128) scale(.8)">
        <PawPrints />
      </g>
      {/* The door in its frame, and the mat. */}
      <path fill="var(--cream)" d="M158 144V56Q158 20 198 20Q238 20 238 56V144" />
      <path fill="var(--blue)" d="M168 144V58Q168 30 198 30Q228 30 228 58V144" />
      <path fill="var(--window)" d="M184 64Q184 46 198 46Q212 46 212 64Q198 66 184 64Z" />
      <path strokeWidth="2.6" d="M198 47v17M178 80Q193 78 208 80V128Q193 130 178 128Z" />
      <circle cx="219" cy="104" r="3.4" fill="var(--glint)" />
      <path fill="var(--paw)" d="M150 141Q198 136 246 141L250 151Q198 147 146 151Z" />
      <path stroke="var(--stripe)" strokeWidth="3" d="M160 145Q198 141.5 236 145" />
      {/* The porch lamp on the wall. */}
      <path fill="var(--smoke)" d="M150 56h8v4h-8Z" />
      <path fill="var(--window)" d="M140 51h10l-1 16h-8Z" />
      <path fill="var(--smoke)" d="M137 51h16l-4-7h-8ZM139 67h12v4h-12Z" />
      <path stroke="var(--grass)" d="M244 139l6-8M251 141l10-12M257 142l7-5" />
      <WaitingCat />
    </svg>
  )
}
