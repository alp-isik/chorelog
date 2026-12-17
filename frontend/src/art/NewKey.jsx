// The register page: a new key on a ring, and a paper tag with a name
// written on it, hung on a nail. A new account is a key to the household.

import { PawPrints } from './Cat'
import './drawings.css'

export default function NewKey() {
  return (
    <svg className="drawing page-art" viewBox="0 -10 270 160" aria-hidden="true">
      <path
        stroke="var(--glint)"
        strokeWidth="3"
        d="M34 52Q35 64 44 64Q35 64 34 76Q34 64 24 64Q33 64 34 52Z"
      />
      <path stroke="var(--glint)" strokeWidth="3" d="M56 30v8M52 34h8" />
      {/* The key hangs down to the left, its blade pointing away from the ring. */}
      <g transform="translate(85 62) rotate(128)">
        <path fill="var(--glint)" d="M13 -5Q46 -6 80 -5V5H75V12H69V8H63V14H56V5Q34 6 13 5Z" />
        <path
          fill="var(--glint)"
          fillRule="evenodd"
          d="M-15 0C-15 -9 -8 -15 0 -15C9 -15 15 -8 15 0C15 9 8 15 0 15C-9 15 -15 8 -15 0ZM-12 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z"
        />
        <path strokeWidth="2.6" d="M20 -6v12M5 -9q6 3 7 9" />
      </g>
      {/* The tag on its string. */}
      <path stroke="var(--smoke)" strokeWidth="2.6" d="M110 57Q122 60 121 71" />
      <g transform="translate(120 84) rotate(10)">
        <path
          fill="var(--cream)"
          fillRule="evenodd"
          d="M-18 -10L-1 -25L18 -10V40Q0 42 -18 40ZM-3.5 -12a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0Z"
        />
        <path strokeWidth="2.6" d="M-11 10q2-8 5-1t4 0 4-1 4 1 4 0" />
        <path stroke="var(--smoke)" strokeWidth="2.4" d="M-11 24q11 1 22 0" />
      </g>
      <path
        fill="var(--smoke)"
        fillRule="evenodd"
        d="M78 40a22 22 0 1 0 44 0a22 22 0 1 0 -44 0ZM84 40a16 16 0 1 0 32 0a16 16 0 1 0 -32 0Z"
      />
      <circle cx="100" cy="19" r="4" fill="var(--smoke)" />
      <path
        stroke="var(--paw)"
        strokeWidth="5"
        opacity=".35"
        d="M150 140l26-5-11 6 36-5-15 6 44-5-21 6 30-5"
      />
      <g transform="translate(196 116) scale(.8)">
        <PawPrints />
      </g>
    </svg>
  )
}
