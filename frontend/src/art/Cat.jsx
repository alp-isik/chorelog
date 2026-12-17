// The ginger cat of the Chores page: it stretches by day and sleeps at
// night. The napping cat alone also lies on the podium (Podium.jsx), and the
// head is on the Login and Start drawings. PawPrints, the cat's tracks, go
// with most drawings.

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

// A filled shape with its markings. The pencil line comes last, so a
// marking never covers it.
function Shape({ d, fill, children }) {
  return (
    <>
      <path fill={fill} stroke="none" d={d} />
      {children}
      <path d={d} />
    </>
  )
}

const HEAD =
  'M82 91C79 80 83 67 88 63Q91 60.5 94.5 64L105 74.5Q115 71.5 125 74.5L135.5 64Q139 60.5 142 63C147 67 151 80 148 91C155 103 152 116 141 121.5C129 128 101 128 89 121.5C78 116 75 103 82 91Z'

// The cat's head, seen from the front. Its middle is at 115 99, and the two
// halves mirror each other. The eyes smile, or sleep with asleep.
export function CatHead({ asleep = false }) {
  return (
    <g strokeWidth="3.2">
      <Shape d={HEAD} fill="var(--ginger)">
        <path
          fill="var(--cream)"
          stroke="none"
          d="M115 95C111 100 97 104 96 113C96 121 104 126.3 115 126.3S134 121 134 113C133 104 119 100 115 95Z"
        />
        <path
          fill="var(--paw)"
          stroke="none"
          d="M91 68.5L99.5 77Q92 79 87 85Q86 76 91 68.5ZM139 68.5L130.5 77Q138 79 143 85Q144 76 139 68.5Z"
        />
        <path
          stroke="var(--stripe)"
          strokeWidth="4.2"
          d="M115 76.5v8M106.5 77.5l1.5 7M123.5 77.5l-1.5 7"
        />
        <g fill="var(--blush)" stroke="none">
          <ellipse cx="94" cy="111" rx="5.5" ry="3.4" />
          <ellipse cx="136" cy="111" rx="5.5" ry="3.4" />
        </g>
      </Shape>
      <path
        strokeWidth="2.4"
        d={asleep ? 'M95 101q5 5.5 10 0M125 101q5 5.5 10 0' : 'M95 103q5-7 10 0M125 103q5-7 10 0'}
      />
      <path fill="var(--pencil)" strokeWidth="1.4" d="M113.4 105h3.2l-1.6 2Z" />
      <path strokeWidth="2" d="M115 107v2M109.5 109q2.75 3.6 5.5 0 2.75 3.6 5.5 0" />
      {/* The side that sleeps on the body shows no whiskers. */}
      <path
        stroke="var(--board-line)"
        strokeWidth="1.7"
        d={`M85 106l-16-3.5M85 111l-16 1.5${asleep ? '' : 'M145 106l16-3.5M145 111l16 1.5'}`}
      />
    </g>
  )
}

// The tail is its middle line, drawn fat in pencil and again in ginger.
const STRETCH_TAIL = 'M226 90C248 84 262 66 256 46C252 28 238 15 222 16C213 17 207 22 206 29'
// Back, rump, hind leg and belly. The open end is behind the head.
const STRETCH_BODY =
  'M120 121L134 86C146 74 164 54 196 53C222 51 240 76 233 100C232 107 229 114 226 120C224 125 222 130 221 134C219 140 219 148 211 148L194 148C185 148 184 138 193 137L199 136C201 130 203 124 200 118C186 126 170 133 152 137'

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
      <g strokeWidth="3.2">
        <path strokeWidth="23.4" d={STRETCH_TAIL} />
        <path stroke="var(--ginger)" strokeWidth="17" d={STRETCH_TAIL} />
        <path
          stroke="var(--stripe)"
          strokeWidth="6"
          strokeLinecap="butt"
          d="M243.4 70.2L256.1 80.8M249.1 54.9L265.7 54.7M241.8 34.3L255.1 24.4M229 25L233.6 9M215.6 27.3L203.4 16.1"
        />
        {/* The far legs. */}
        <path
          fill="var(--cream)"
          d="M96 118C80 122 64 127 52 129C43 127 32 131 32 137.5C32 144 41 144 48 143C66 141 84 137 100 134M190 121C186 128 183 133 182 137C173 136 171 148 180 148L194 148"
        />
        <Shape d={STRETCH_BODY} fill="var(--ginger)">
          <path
            fill="var(--cream)"
            stroke="none"
            d="M200 118C186 126 170 133 152 137L120 121C140 126 180 112 200 118ZM226 120C224 125 222 130 221 134C219 140 219 148 211 148L194 148C185 148 184 138 193 137L199 136C201 130 203 124 200 118Q212 113 226 120Z"
          />
          <path
            fill="var(--stripe)"
            stroke="none"
            d="M146.6 73.7Q153.9 85.7 160.1 88.3Q160.1 80.6 152.8 68.6ZM158.6 64.5Q166.1 81.9 173.2 87.1Q173.9 77.5 166.4 60.1ZM174.1 56.9Q177.5 73.3 183.3 79.2Q186.2 70.9 182.7 54.4ZM193.1 53.1Q193.8 73.4 198.6 81.9Q202.8 73 202 52.7ZM211 54.7Q204.3 70.1 205.5 78.8Q212.3 74.2 219 58.8ZM224.1 63.2Q210.9 75.7 208 84.6Q216.4 82.8 229.6 70.3ZM232.9 77.7Q219.7 82.5 214.9 88.4Q221.4 90.3 234.5 85.5ZM234.3 94.4Q223.9 93.5 218.6 96.6Q222.3 100.3 232.8 101.2Z"
          />
        </Shape>
        <path strokeWidth="2.2" d="M200 118q-1-9 6-15" />
        {/* The near front leg. */}
        <Shape
          d="M120 121C104 127 88 133 76 136C66 134 55 138 55 144.5C55 151 64 151 71 150C97 147 126 142 152 137"
          fill="var(--cream)"
        >
          <path
            stroke="var(--stripe)"
            strokeWidth="5.5"
            strokeLinecap="butt"
            d="M96 129.5q3 8 2.5 17M114 123q4 9 4 20"
          />
        </Shape>
        <path
          strokeWidth="2"
          d="M60.5 149.5q-1-4 2.5-6M67 150q-1-4 2.5-6M37.5 142.5q-1-4 2.5-6M44 143q-1-4 2.5-6M190.5 147q-1-4 2.5-6M197 147.5q-1-4 2.5-6"
        />
      </g>
      <g transform="translate(-9 0) rotate(-8 115 99)">
        <CatHead />
      </g>
      <g transform="translate(305 97)">
        <PawPrints />
      </g>
    </g>
  )
}

const NAP_BODY = 'M88 97A72 51 0 1 1 232 97A72 51 0 1 1 88 97Z'
// The tail lies around the front. Its open end is on the body's line.
const NAP_TAIL =
  'M229 111C218 124 196 128 172 127S152 125 146 125C136 125 133 143 145 145C170 149 198 150 214 144C226 139 233 124 231 106'

// The cat curled up asleep, without the night sky around it.
export function NappingCat() {
  return (
    <>
      <g strokeWidth="3.2">
        <Shape d={NAP_BODY} fill="var(--ginger)">
          <path
            fill="var(--stripe)"
            stroke="none"
            d="M137.7 48.4Q138.9 66.5 144.4 73.5Q148.8 64.8 147.5 46.6ZM167 46.1Q163.5 68.2 167.4 78.4Q174.4 69.6 178 47.5ZM194.2 51.9Q186.7 70 188.4 80.1Q196.6 74.6 204.2 56.5ZM215.1 63.8Q200.3 80.7 197.8 91.8Q208.1 88.5 222.8 71.7ZM228.2 79.9Q211.5 87.2 206 95Q214.8 96.6 231.5 89.4ZM232.3 97.9Q217 96.2 209.7 99.9Q215.6 105.1 230.9 106.8Z"
          />
        </Shape>
        <Shape d={NAP_TAIL} fill="var(--ginger)">
          <path
            stroke="var(--stripe)"
            strokeWidth="5"
            d="M222 120q4 3 5.5 7.5M207.5 127.5q-3 8-2.5 17M189 129.5q-3 8-2.5 16.5M171 129q-3 8-2.5 16.5M155 128q-3 7-2.5 15.5"
          />
        </Shape>
        {/* A front paw under the chin, and the shoulder behind the head. */}
        <ellipse cx="125" cy="140.5" rx="10" ry="6" fill="var(--cream)" />
        <path strokeWidth="2.2" d="M136 96q16 8 13 26" />
      </g>
      <g transform="translate(-15 15) rotate(-14 115 99)">
        <CatHead asleep />
      </g>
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
