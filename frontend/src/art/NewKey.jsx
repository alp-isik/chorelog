// The register page: a new key on a ring, and a paper name tag with a
// little house on it. A new account is a key to the household.

import { PawPrints } from './Cat'
import './drawings.css'

export default function NewKey() {
  return (
    <svg className="drawing page-art" viewBox="0 -10 270 160" aria-hidden="true">
      {/* Down a little, so the ring clears the chore chart above it. */}
      <g transform="translate(0 12)">
        <path
          stroke="var(--glint)"
          strokeWidth="3"
          d="M50 17q1 16 13 16-12 0-13 16-1-16-13-16 12 0 13-16Z"
        />
        <path className="day-only" stroke="var(--glint)" d="M180 22l7-12M191 32l13-8M197 44l14-2" />
        <path
          className="night-only"
          stroke="var(--glint)"
          strokeWidth="3"
          d="M185 9v15m-7-8h14M210 33v9m-5-5h10M29 71v9m-5-5h10"
        />

        {/* The key ring. */}
        <circle cx="118" cy="30" r="27" strokeWidth="10" />
        <circle cx="118" cy="30" r="27" strokeWidth="4" stroke="var(--smoke)" />
        <path stroke="var(--foam)" strokeWidth="2.5" d="M96 17q6-10 16-12" />

        {/* A brass key with a shine along the blade. */}
        <g transform="translate(94 63) rotate(39)">
          <path
            fill="var(--glint)"
            fillRule="evenodd"
            d="M-7 20C-36 11-25-26 1-24C29-23 33 12 7 21L8 85Q2 90-7 87L-8 80H-19V69H-12V62H-21L-20 51H-7ZM-6-10a6 6 0 1 0 12 0 6 6 0 1 0-12 0Z"
          />
          <path fill="var(--ginger)" d="M-10 20q11-2 20 0v7q-12 2-20 0Z" />
          <path stroke="var(--cream)" strokeWidth="3" d="M-16-4q-2 10 7 15M2 34v44" />
          <path stroke="var(--stripe)" d="M-2 33v35" />
        </g>

        {/* The front of the ring passes through the key. */}
        <path strokeWidth="10" d="M91 29q0 17 10 26" />
        <path stroke="var(--smoke)" strokeWidth="4" d="M91 27q0 18 10 28" />

        {/* The name tag. */}
        <g transform="translate(160 61) rotate(-14)">
          <path fill="var(--cream)" d="M-28 7L-9-14q9-3 18 0L28 7l-1 60q-25 3-54 0Z" />
          <circle r="5" fill="var(--brown)" strokeWidth="2.6" />
          <path fill="var(--blue)" d="M-12 28v14q12 1 24 0V28L0 18Z" />
          <path fill="var(--paw)" d="M-18 28L0 12l18 16-4 4L0 20l-14 12Z" />
          <path fill="var(--window)" strokeWidth="2.4" d="M-4 42v-6q4-8 8 0v6Z" />
          <path strokeWidth="2.6" d="M-19 56q9-17 8-2c0 8 8-9 10-1s7-6 9 0q1 6 11 1" />
        </g>
        <path stroke="var(--board-line)" strokeWidth="3" d="M160 61Q128 56 137 43Q144 36 160 61Z" />

        <g transform="translate(225 90) scale(.83)">
          <PawPrints />
        </g>
      </g>
    </svg>
  )
}
