// The profile page: a shelf of your own things. Your mug, a trophy for the
// points and a few books.

import './drawings.css'

export default function TrophyShelf() {
  return (
    <svg className="drawing page-art" viewBox="0 0 280 124" aria-hidden="true">
      {/* The shelf and its brackets. */}
      <path fill="var(--brown-dark)" d="M45 103l1 16 23-16M233 102l-1 17-24-16" />
      <path fill="var(--brown)" d="M17 93q114-3 246 0l-1 12q-128-3-245 1Z" />
      <path stroke="var(--brown-dark)" strokeWidth="2.5" d="M32 99l28-1m129 1q23-2 43 0" />

      {/* The mug with a heart. */}
      <path
        stroke="var(--smoke)"
        strokeWidth="3"
        d="M55 40c-11-11 9-13 2-24M68 37c-9-13 17-15 5-30"
      />
      <path fill="var(--grass)" d="M23 85c-3-10 74-9 72-1-2 12-67 12-72 1Z" />
      <path fill="var(--blue)" d="M38 57C12 42 6 79 39 77L38 70C17 70 25 54 39 65Z" />
      <path fill="var(--blue)" d="M33 52C31 44 86 42 86 51Q86 78 76 84Q63 88 45 85Q34 80 33 52Z" />
      <ellipse
        cx="60"
        cy="52"
        rx="23"
        ry="4"
        fill="var(--pencil)"
        stroke="var(--foam)"
        strokeWidth="2.7"
      />
      <path fill="var(--paw)" strokeWidth="2.6" d="M61 66c-9-12-21 3 0 13 19-12 9-24 0-13Z" />

      {/* The trophy. */}
      <path className="day-only" stroke="var(--glint)" d="M117 17l-8-9M141 13V4M164 17l9-10" />
      <path
        className="night-only"
        stroke="var(--glint)"
        strokeWidth="3"
        d="M106 8v12m-6-6h12M170 4v12m-6-6h12M253 22v9m-5-5h10"
      />
      <path
        fill="var(--glint)"
        d="M118 34C81 17 88 64 129 60L124 53C97 52 95 31 117 42ZM164 33C199 19 193 62 156 60L158 53C184 51 185 32 165 41Z"
      />
      <path fill="var(--glint)" d="M136 62q2 14-11 18v6h32v-6q-13-4-11-18Z" />
      <path fill="var(--glint)" d="M113 26q26-4 56-1c0 59-56 59-56 1Z" />
      <path stroke="var(--foam)" d="M120 33q1 16 9 21" />
      <path
        fill="var(--cream)"
        strokeWidth="2.6"
        d="M142 31l4 8 9 1-7 7 2 9-8-4-9 4 2-9-7-6 10-2Z"
      />
      <path fill="var(--brown-dark)" d="M120 92l2-11q18-2 38 0l2 11Z" />

      {/* The books, the last one leaning. */}
      <path fill="var(--grass)" d="M190 92l-3-45q9-4 17-1l2 46Z" />
      <path fill="var(--blue)" d="M206 92l-2-58q8-3 18-1l1 59Z" />
      <path fill="var(--paw)" d="M224 92l12-48q10 0 16 5l-13 44Z" />
      <path
        stroke="var(--cream)"
        strokeWidth="2.7"
        d="M193 55l6-1m-4 28h5m10-40 7-1m-6 7h6m-5 34h6m19-25 8 2"
      />
    </svg>
  )
}
