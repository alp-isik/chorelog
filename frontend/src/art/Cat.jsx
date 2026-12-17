// The ginger cat of the Chores page: it stretches by day and sleeps at
// night. The napping cat alone also lies on the podium (Podium.jsx).
// PawPrints, the cat's tracks, go with most drawings.

import './drawings.css'

export function PawPrints() {
  return (
    <g fill="var(--paw)" stroke="none">
      {[0, 1].map((step) => (
        <g key={step} transform={step ? 'translate(32 21) rotate(16)' : 'rotate(-8)'}>
          <path d="M-8 7C-8 3 -3 -3 0 -3S9 4 8 8C7 14 2 10 0 10S-9 13 -8 7Z" />
          <ellipse cx="-10" rx="3" ry="4" transform="rotate(-23 -10 0)" />
          <ellipse cx="-4" cy="-8" rx="3" ry="4.5" />
          <ellipse cx="4" cy="-8" rx="3" ry="4.5" />
          <ellipse cx="10" rx="3" ry="4" transform="rotate(23 10 0)" />
        </g>
      ))}
    </g>
  )
}

function StretchingCat() {
  return (
    <g className="day-only">
      <path
        stroke="var(--glint)"
        strokeWidth="4.5"
        d="M60 44l14 9M78 25l7 16M106 19l-2 18M131 32l-10 11"
      />
      <path
        stroke="var(--grass)"
        d="M9 120l7 7M20 108l5 16 8-13M246 129l1-11M251 128l11-19M258 129l6-8M266 131l8-6"
      />
      <path
        stroke="var(--grass)"
        strokeWidth="6"
        opacity=".35"
        d="M21 145l21-6-11 8 31-10-17 11 48-8-22 9 45-8-21 9 55-9-21 10 46-11-20 10 46-12-19 10 42-11-12 8 44-9-19 8"
      />
      {/* Curled tail and rear paws. */}
      <path
        fill="var(--ginger)"
        d="M219 78C254 67 248 20 217 34C202 41 198 24 211 15C249-10 292 56 236 86"
      />
      <path
        fill="var(--stripe)"
        stroke="none"
        d="M211 16Q226 8 225 29C203 43 204 21 211 16M234 12Q233 20 228 29L237 32Q246 26 247 18M258 32Q252 39 242 39L244 48Q255 46 261 42M256 65Q252 58 243 56L240 63L250 72"
      />
      <path
        fill="var(--cream)"
        d="M83 117Q76 122 49 129C33 134 37 147 55 143L112 135 181 92Q181 122 165 130C153 141 179 140 184 128L201 105"
      />
      <path strokeWidth="2.4" d="M44 142q-1-5 4-7M50 143q-1-4 3-6M168 138l4-6" />
      {/* Back, belly and outstretched front leg. */}
      <path
        fill="var(--cream)"
        d="M115 104C150 92 167 48 206 56C235 63 246 99 223 132C217 143 195 146 194 137Q193 132 207 125Q197 121 197 111C174 136 128 145 87 151C66 155 61 141 77 138L123 124"
      />
      <path
        fill="var(--ginger)"
        stroke="none"
        d="M130 121C157 90 178 50 206 58C226 63 240 88 229 112Q219 129 203 106L199 97 196 102 194 98C177 121 122 139 94 140L89 136Z"
      />
      <path
        fill="var(--stripe)"
        stroke="none"
        d="M155 91Q165 91 169 107Q166 119 163 111L150 97M165 79Q176 82 179 100Q176 106 173 101Q168 90 158 86M173 70Q187 73 191 92Q187 96 184 92Q181 81 167 76M189 60Q205 68 205 86Q202 92 199 85Q193 69 181 64M202 58Q219 68 220 85Q217 93 214 83Q210 66 196 59M230 79Q230 99 223 102L221 100Q227 91 226 72M109 131l8 10 9-3-7-11M77 121l8 9-8 2-8-8"
      />
      <path
        strokeWidth="2.4"
        d="M73 149q0-4 4-6M80 151q-1-4 3-7M200 141q-1-4 3-7M206 141q0-4 3-6"
      />
      {/* Ears, cheeks and whiskers. */}
      <path
        fill="var(--cream)"
        d="M81 121Q69 93 92 79Q99 60 106 59Q109 58 117 75Q127 75 134 80Q152 71 155 74L151 97Q159 116 123 124Q96 136 81 121Z"
      />
      <path
        fill="var(--ginger)"
        stroke="none"
        d="M88 85L105 63 115 77 134 82 153 76 149 97Q157 109 139 118Q129 110 121 96Q110 78 88 85"
      />
      <path
        fill="var(--stripe)"
        stroke="none"
        d="M110 78l-5 9 4 1 8-10M121 79l-8 10 4 2 11-10M133 83l-11 8 4 3 12-8M146 100l-10 3 5 3 9-1"
      />
      <path
        fill="var(--paw)"
        stroke="none"
        d="M99 78l7-12 5 10M140 87l11-8-3 14M84 99q7-4 10 3-7 6-10-3M120 107q9-5 11 2-7 6-11-2"
      />
      <path d="M91 88q5-3 8 4M115 99q6-5 12 0M101 96l4 1-3 2Z" />
      <path
        strokeWidth="2.6"
        d="M96 103q4 4 6-4 0 10 7 8M84 90L63 78M82 95l-20-5M83 100l-24 2M130 106l19 5M129 110l15 8M125 114l12 11"
      />
      <g transform="translate(305 97)">
        <PawPrints />
      </g>
    </g>
  )
}

// The cat curled up asleep, without the night sky around it.
export function NappingCat() {
  return (
    <>
      <path fill="var(--ginger)" d="M85 111C93 34 194 22 222 76C240 120 209 147 157 141L109 135Z" />
      <path
        fill="var(--stripe)"
        stroke="none"
        d="M145 48l-9 21q-11 2-3-20M171 48q-14 6-17 17-9 3-2-10l6-9M198 56q-17 1-25 11-13 8-9-3l17-13M215 68q-17-1-25 6-7 2-8-3l23-10M225 87q-11-6-22-5-9 5 0 7l23 6M225 106l-18-8q-12-2-5 6l20 11"
      />
      <path
        fill="var(--cream)"
        d="M80 136Q57 128 77 109L71 82Q73 77 94 85Q100 79 117 77Q125 60 131 59Q136 61 140 81C160 94 160 133 115 137Q91 140 80 136Z"
      />
      <path
        fill="var(--ginger)"
        stroke="none"
        d="M77 104L73 83Q77 82 93 88Q109 78 118 79L131 62 138 81Q151 91 150 105Q135 122 107 101Q97 98 81 121L73 119Z"
      />
      <path
        fill="var(--stripe)"
        stroke="none"
        d="M94 87l7 11 3-2-4-11M105 84l4 10 4-1-2-11M115 81l3 10 4-1-1-14"
      />
      <path
        fill="var(--paw)"
        stroke="none"
        d="M79 100l-2-13 11 5M123 78l8-10 4 12M84 123q6-5 10 0-4 6-10 0M129 113q7-5 11 0-4 6-11 0"
      />
      <path d="M93 115q9 10 12-2M124 107q8 7 11-6M115 116l5-1-2 3Z" />
      <path
        strokeWidth="2.6"
        d="M113 124q7 3 5-6 3 7 8 1M85 121l-22 5M82 127l-16 8M145 100l17-7M145 106l18-1M150 113l12 3M153 96q9-15 24-15M151 98q11-4 17 3"
      />
      <path fill="var(--ginger)" d="M197 116C179 126 126 105 122 130C117 157 217 145 222 114" />
      <path
        fill="var(--cream)"
        stroke="none"
        d="M143 121Q150 131 143 142Q121 139 124 130Q127 122 143 121"
      />
      <path
        fill="var(--stripe)"
        stroke="none"
        d="M143 120q7 8 1 21l9 1q8-13-2-22M163 120q8 11 2 22l10-1q5-12-4-19M184 121q9 10 5 17l9-3q2-9-6-15M200 115q10 4 9 14l7-8q-3-9-12-10"
      />
    </>
  )
}

function SleepingCat() {
  return (
    <g className="night-only">
      <path
        fill="var(--glint)"
        stroke="none"
        d="M96 18C73 13 69 51 96 49Q102 48 105 41C87 46 83 25 96 18"
      />
      <path
        stroke="var(--glint)"
        strokeWidth="3"
        d="M44 54v13M38 60h12M148 13v11M142 18h12M244 36v15M237 43h14"
      />
      <path
        stroke="var(--grass)"
        d="M8 118l7 6M16 105l6 19M29 123l7-10M235 129l3-8M242 130l6-14M247 132l7-5"
      />
      <path
        stroke="var(--paw)"
        strokeWidth="5"
        opacity=".35"
        d="M32 141l30-10-15 12 36-12-17 14 51-12-30 14 48-10-21 12 58-13-28 15 53-13-20 12 42-15-16 10 36-10"
      />
      <NappingCat />
      <g transform="translate(282 97)">
        <PawPrints />
      </g>
    </g>
  )
}

export function ChoreCat() {
  return (
    <svg className="drawing chore-cat" viewBox="0 0 350 160" aria-hidden="true">
      <StretchingCat />
      <SleepingCat />
    </svg>
  )
}
