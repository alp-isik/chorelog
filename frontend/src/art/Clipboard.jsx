// The new and edit chore pages: a clipboard with a chore list, two ticked
// and one being written, and the pencil beside it.

import { PawPrints } from './Cat'
import './drawings.css'

export default function Clipboard() {
  return (
    <svg className="drawing page-art" viewBox="0 0 280 124" aria-hidden="true">
      <g transform="translate(59 58) scale(-.9 .9)">
        <PawPrints />
      </g>
      <path
        stroke="var(--grass)"
        opacity=".35"
        strokeWidth="6"
        d="M61 115l37-8-14 11 43-10-18 11 43-9-17 10 47-10-18 9 41-10-16 8 30-7"
      />

      <g transform="rotate(-7 130 62)">
        {/* The board with two sheets of paper. */}
        <path
          fill="var(--brown)"
          d="M83 21q0-6 6-6 42-3 85 0 5 0 5 6l1 84q0 6-6 6-47 2-87 0-5 0-5-6Z"
        />
        <path fill="var(--block-side)" d="M91 24h80l2 77q-41 4-82 2Z" />
        <path fill="var(--foam)" d="M92 23q39-2 80 0l-1 60-16 16q-32 2-65-1Z" />
        <path fill="var(--blue)" d="M155 99q4-9 1-15l15-1q-4 11-16 16Z" />

        {/* The clip. */}
        <path fill="var(--smoke)" d="M109 27l2-13 10-1c0-14 20-14 20 0l10 1 2 13Z" />
        <path stroke="var(--cream)" strokeWidth="3" d="M120 20h22" />

        {/* Two chores done and one still being written. */}
        <path
          strokeWidth="2.6"
          d="M102 37l12 1-1 12-12-1ZM101 57h13v12l-13 1ZM101 77l12-1v13h-12Z"
        />
        <path stroke="var(--grass)" strokeWidth="4.6" d="M103 41l5 6 12-14M103 61l5 6 11-13" />
        <path stroke="var(--smoke)" strokeWidth="3.2" d="M126 44q12-2 32 0M125 64q8 1 22-1" />
        <path strokeWidth="2.6" d="M123 84q6-11 9-3t8 0q4-6 7 1l5-1" />
      </g>

      {/* The pencil with its eraser. */}
      <g transform="translate(154 78) rotate(-32)">
        <path fill="var(--glint)" d="M0 0l20-9q38-1 78 0V9Q61 10 20 9Z" />
        <path fill="var(--paw)" d="M87-9h11c13 0 13 18 0 18H87Z" />
        <path fill="var(--smoke)" d="M81-10h9v20h-9Z" />
        <path stroke="var(--stripe)" strokeWidth="3" d="M23 3h53" />
        <path stroke="var(--foam)" strokeWidth="2.6" d="M25-4h46" />
        <path fill="var(--cream)" strokeWidth="2.8" d="M0 0l20-9-3 6 4 4-4 4 3 4Z" />
        <path fill="var(--pencil)" strokeWidth="2" d="M0 0l8-4v8Z" />
      </g>

      <path
        stroke="var(--glint)"
        strokeWidth="3"
        d="M198 5q0 14 11 14-11 0-11 14-1-14-12-14 11 0 12-14Z"
      />
      <path
        className="night-only"
        stroke="var(--glint)"
        strokeWidth="3"
        d="M234 74v10m-5-5h10M55 21v8m-4-4h8"
      />
    </svg>
  )
}
