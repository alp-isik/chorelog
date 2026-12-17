// The Manage page: an open toolbox, with the hammer, screwdriver and wrench
// to fix the chore list, and a tape measure on the floor.

import { PawPrints } from './Cat'
import './drawings.css'

export default function Toolbox() {
  return (
    <svg className="drawing page-art" viewBox="0 0 290 124" aria-hidden="true">
      <path
        stroke="var(--grass)"
        opacity=".35"
        strokeWidth="6"
        d="M24 113l35-7-14 10 38-8-15 10 47-10-21 10 47-9-18 10 44-9-16 9 47-10-17 8 48-8-17 8 33-6"
      />
      <path stroke="var(--grass)" d="M240 101l4-14m4 16 10-13m-1 18 8-5" />
      <g transform="translate(243 44) scale(.85)">
        <PawPrints />
      </g>

      {/* The back of the box and its handle. */}
      <path fill="var(--paw)" d="M82 64l8-20q65-4 122 0l10 20Z" />
      <path fill="var(--brown-dark)" d="M82 64l8-14q60-4 122 0l10 14Z" />
      <path fill="var(--blue)" d="M119 52l1-25c0-10 64-10 64-1l1 25h-9l-1-21q-24-3-46 1l-1 21Z" />

      {/* The tools, behind the front of the box. */}
      <g transform="translate(112 69) rotate(-25)">
        <path fill="var(--brown)" d="M-7 0q3-24 1-46H6Q4-18 7 0Z" />
        <path fill="var(--smoke)" d="M-22-60h12l3 3c16-4 29 2 33 14q-13-8-20 0H-7l-4-3h-11Z" />
        <path stroke="var(--foam)" strokeWidth="2.6" d="M-16-55v5" />
      </g>
      <g transform="translate(151 69) rotate(7)">
        <path fill="var(--smoke)" d="M-3-20v-26l-2-7 2-9h6l2 9-2 7v26Z" />
        <path fill="var(--glint)" d="M-9 0l2-23q-6-9 6-8h7q7 0 2 8L10 0Z" />
        <path stroke="var(--stripe)" strokeWidth="3" d="M-3-19v12m6-12v12" />
      </g>
      <g transform="translate(190 67) rotate(23)">
        <path fill="var(--smoke)" d="M-6 1l1-33q-17-13-1-28l1 14 10 1 1-15q16 15-1 28L6 1Z" />
        <path stroke="var(--foam)" strokeWidth="2.5" d="M0-29v17" />
      </g>

      {/* The front of the box and its clasp. */}
      <path fill="var(--paw)" d="M82 64q64-4 140 0l-5 40q0 7-9 7-60 2-114-1-7 0-8-7Z" />
      <path fill="var(--stripe)" d="M80 61q74-3 144 0l-1 12q-70-3-142 0Z" />
      <path fill="var(--glint)" d="M141 67q12-2 22 0l-1 17q-10 2-20 0Z" />
      <path strokeWidth="3" d="M148 77h8" />
      <path stroke="var(--cream)" d="M94 81l1 14q0 6 6 6" />

      {/* The tape measure. */}
      <path fill="var(--cream)" d="M22 101q25 3 42-1v12q-22 2-42 0Z" />
      <path strokeWidth="2.4" d="M21 98v14m9-10v4m8-4v6m8-6v4" />
      <path fill="var(--glint)" d="M55 111c-14-46 41-46 33-4q0 6-8 6H61Z" />
      <circle cx="70" cy="95" r="8" fill="var(--cream)" strokeWidth="3" />
      <path stroke="var(--glint)" d="M35 78l-10-5m18-4-8-10m18 6-3-12" />
    </svg>
  )
}
