// The profile page: a shelf of your own things. Your mug, a trophy for the
// points, a few books and a prize ribbon on the wall.

import './drawings.css'

export default function TrophyShelf() {
  return (
    <svg className="drawing page-art" viewBox="0 0 280 124" aria-hidden="true">
      <g className="day-only" stroke="var(--glint)" strokeWidth="4">
        <path d="M120 22l-8-7M150 16V6M180 22l8-7" />
      </g>
      <g className="night-only" stroke="var(--glint)" strokeWidth="3">
        <path d="M116 8v10M111 13h10M188 6v10M183 11h10M262 30v8M258 34h8" />
      </g>
      {/* The prize ribbon. */}
      <path fill="var(--paw)" d="M34 58L28 84L36 80L41 86L43 60ZM46 60L50 86L55 79L62 82L54 57Z" />
      <circle cx="44" cy="46" r="16" fill="var(--paw)" />
      <circle
        cx="44"
        cy="46"
        r="11"
        stroke="var(--stripe)"
        strokeWidth="2.6"
        strokeDasharray="3 3.6"
      />
      <circle cx="44" cy="46" r="6.5" fill="var(--cream)" strokeWidth="2.6" />
      {/* The shelf. */}
      <path fill="var(--brown-dark)" d="M66 104L66 118L82 104ZM236 104L236 118L220 104Z" />
      <path fill="var(--brown)" d="M22 95Q140 92 258 95L258 105Q140 103 22 105Z" />
      {/* The mug with a heart. */}
      <path d="M76 52c-7-9 6-10 0-19M90 50c-7-9 9-11 2-21" stroke="var(--smoke)" strokeWidth="3" />
      <path fill="var(--blue)" d="M100 68C116 64 117 90 100 88V82C108 83 109 72 100 74Z" />
      <path fill="var(--blue)" d="M66 61Q66 93 70 94.5Q83 96 96 94.5Q100 93 100 61Z" />
      <ellipse
        cx="83"
        cy="61"
        rx="17"
        ry="3.5"
        fill="var(--pencil)"
        stroke="var(--foam)"
        strokeWidth="2.6"
      />
      <path fill="var(--paw)" strokeWidth="2.6" d="M83 74c-3-5-10-2-6 4l6 6 6-6c4-6-3-9-6-4Z" />
      {/* The trophy. */}
      <path
        fill="var(--glint)"
        d="M130 34C110 32 112 59 134 58V52C120 52 118 39 130 40ZM170 34C190 32 188 59 166 58V52C180 52 182 39 170 40Z"
      />
      <path fill="var(--glint)" d="M139 84h22v11h-22Z" />
      <path fill="var(--glint)" d="M146 64h8v20h-8Z" />
      <path fill="var(--glint)" d="M128 30Q150 28 172 30Q172 62 150 65Q128 62 128 30Z" />
      <path stroke="var(--foam)" strokeWidth="3" opacity=".8" d="M135 37q0 14 6 20" />
      <path
        fill="var(--cream)"
        strokeWidth="2.6"
        d="M150 35l3.5 7 7.5 1-5.5 5 1.5 7.5-7-3.5-7 3.5 1.5-7.5-5.5-5 7.5-1Z"
      />
      <path fill="var(--brown-dark)" d="M134 95V86H166V95Z" />
      {/* The books, the last one leaning. */}
      <path fill="var(--grass)" d="M204 95V60Q209 58 214 60V95Z" />
      <path fill="var(--blue)" d="M214 95V54Q220 52 226 54V95Z" />
      <path fill="var(--paw)" d="M228 95L244 62L253 66L238 97Z" />
      <path strokeWidth="2.6" d="M204 68h10M214 62h12M214 86h12" />
    </svg>
  )
}
