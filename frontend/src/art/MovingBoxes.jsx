// The start page: moving boxes for a new home, and the cat peeking out of
// the open one. The sun by day, the moon at night, as on the cottage.

import './drawings.css'

function PeekingCat() {
  return (
    <>
      <path fill="var(--ginger)" d="M62 25L60 8L73 18ZM77 18L90 8L89 25Z" />
      <path fill="var(--paw)" stroke="none" d="M63 21l-1-9 6 6ZM82 17l6-5v9Z" />
      <path
        fill="var(--ginger)"
        d="M59 31C58 21 66 16 75 16C84 16 92 21 91 31C91 41 84 45 75 45C66 45 59 41 59 31Z"
      />
      <path stroke="var(--stripe)" strokeWidth="3.4" d="M70 19l1 5M75 18v6M80 19l-1 5" />
      <circle cx="68.5" cy="29" r="2.8" fill="var(--pencil)" stroke="none" />
      <circle cx="81.5" cy="29" r="2.8" fill="var(--pencil)" stroke="none" />
      <path fill="var(--pencil)" strokeWidth="2" d="M73.5 33.5h3l-1.5 2Z" />
      <path strokeWidth="2" d="M64 34l-11-1M64 36.5l-10 3M86 34l11-1M86 36.5l10 3" />
    </>
  )
}

export default function MovingBoxes() {
  return (
    <svg className="drawing moving-boxes" viewBox="0 0 170 120" aria-hidden="true">
      <g className="day-only" stroke="var(--glint)" strokeWidth="4">
        <path d="M150 34l-9 4M148 16l-8 9M132 6l-3 11" />
      </g>
      <g className="night-only">
        <path
          fill="var(--glint)"
          stroke="none"
          d="M144 8C162 5 165 35 144 34Q139 33 137 28C151 31 154 15 144 8"
        />
        <path stroke="var(--glint)" strokeWidth="3" d="M120 12v8M116 16h8M160 50v8M156 54h8" />
      </g>
      <path
        stroke="var(--paw)"
        strokeWidth="5"
        opacity=".35"
        d="M18 116l26-5-11 6 36-5-15 6 44-5-21 6 40-5-17 6 30-5"
      />
      {/* The big box below. */}
      <path fill="var(--brown-dark)" d="M100 113V70L114 60V103Z" />
      <path fill="var(--brown)" d="M30 70L44 60H114L100 70Z" />
      <path fill="var(--brown)" d="M30 70Q65 69 100 70V113Q65 114 30 113Z" />
      <path fill="var(--cream)" d="M58 70h12v13h-12Z" />
      <path strokeWidth="2.6" d="M41 102v-12M37 94l4-5 4 5M49 102v-12M45 94l4-5 4 5" />
      {/* The open box on top: back flap, inside, the cat, then the front. */}
      <path fill="var(--brown-dark)" d="M54 32H104L100 20H58Z" />
      <path fill="var(--pencil)" d="M46 38L54 32H104L96 38Z" />
      <PeekingCat />
      <path fill="var(--brown-dark)" d="M96 66V38L104 32V60Z" />
      <path fill="var(--brown)" d="M46 38Q71 37 96 38V66Q71 67 46 66Z" />
      <path fill="var(--brown)" d="M46 38L54 32L40 22L33 29Z" />
      <path fill="var(--brown)" d="M96 38L104 32L118 26L110 32Z" />
      <path fill="var(--cream)" d="M54 45V38Q54 33 60 33Q66 33 66 38V45Q60 47 54 45Z" />
      <path fill="var(--cream)" d="M84 45V38Q84 33 90 33Q96 33 96 38V45Q90 47 84 45Z" />
      <path strokeWidth="2" d="M58 46v-3M62 46v-3M88 46v-3M92 46v-3" />
      {/* A small box on the ground. */}
      <path fill="var(--brown-dark)" d="M146 113V90L154 84V107Z" />
      <path fill="var(--brown)" d="M118 90L126 84H154L146 90Z" />
      <path fill="var(--brown)" d="M118 90Q132 89 146 90V113Q132 114 118 113Z" />
      <path fill="var(--cream)" stroke="none" d="M129 90h6v23h-6Z" />
      <path strokeWidth="2.6" d="M129 90v23M135 90v23" />
    </svg>
  )
}
