import './chore-art.css'

function PawPrints() {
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
    <g className="stretch">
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

function SleepingCat() {
  return (
    <g className="nap">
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
      <g transform="translate(282 97)">
        <PawPrints />
      </g>
    </g>
  )
}

export function ChoreCat() {
  return (
    <svg className="chore-cat" viewBox="0 0 350 160" aria-hidden="true">
      <StretchingCat />
      <SleepingCat />
    </svg>
  )
}

function Bucket() {
  return (
    <>
      <path stroke="var(--grass)" d="M83 90l6 6M95 78l4 15 7-12M270 96l5-9M279 97l6-5" />
      <path fill="var(--blue)" d="M121 44L132 91C135 101 180 98 184 90L191 38Z" />
      <path stroke="var(--foam)" opacity=".8" d="M131 53l7 32" />
      <path fill="var(--blue)" d="M120 40C109 54 132 58 186 46Q202 40 191 31Q163 25 120 40Z" />
      <path
        fill="var(--foam)"
        d="M125 43Q123 38 128 37C124 30 132 23 141 28C140 19 151 13 158 21C162 7 180 10 178 23Q190 21 187 32C198 29 191 42 187 41Q188 55 179 49Q175 38 166 41Q144 46 125 43Z"
      />
      <path d="M122 54C109 88 159 69 170 49" />
      <circle cx="170" cy="48" r="3" fill="var(--cream)" />
      <circle cx="207" cy="11" r="6" />
      <circle cx="215" cy="34" r="5" />
      <path
        stroke="var(--glint)"
        strokeWidth="3"
        d="M252 11Q253 26 264 26Q252 26 252 41Q252 26 240 26Q251 26 252 11Z"
      />
      <path
        fill="var(--cream)"
        d="M211 74L200 91Q198 99 208 94Q208 101 218 96Q221 101 228 97Q233 102 238 97Q245 102 248 97Q259 102 257 94L254 78Z"
      />
      <path
        stroke="var(--pencil)"
        strokeWidth="2.6"
        d="M211 89l4-8M220 90l3-8M230 90l1-7M240 90v-6M249 92l-1-7"
      />
      <path
        fill="var(--ginger)"
        d="M208 76Q203 66 217 66L247 68 271 51C278 45 286 55 279 60L257 73Q261 81 254 80Z"
      />
    </>
  )
}

function Cup() {
  return (
    <>
      <path stroke="var(--glint)" d="M216 33l8-12M225 42l13-8M230 51l14-2" />
      <path d="M155 31c-10-13 9-10 1-22M170 30c-9-12 16-12 3-26" />
      <path fill="var(--grass)" d="M115 84C115 68 198 68 200 82C199 101 119 103 115 84Z" />
      <path fill="var(--ginger)" d="M184 56C211 41 217 76 180 75L183 68C204 67 202 53 184 63Z" />
      <path
        fill="var(--ginger)"
        d="M128 49Q128 92 143 86Q171 89 177 83Q189 72 189 48C188 38 130 39 128 49Z"
      />
      <ellipse cx="158" cy="49" rx="27" ry="4.5" fill="var(--pencil)" stroke="var(--foam)" />
      <path
        fill="var(--grass)"
        stroke="var(--pencil)"
        strokeWidth="3"
        d="M154 78Q155 71 163 69Q168 59 174 61Q174 69 163 69M154 76Q144 74 144 65Q154 66 154 76"
      />
    </>
  )
}

function CategoryDrawing({ name }) {
  switch (name.toLowerCase()) {
    case 'cleaning':
      return <Bucket />
    case 'kitchen':
      return <Cup />
    case 'bathroom':
      return (
        <>
          <circle cx="115" cy="22" r="6" />
          <circle cx="129" cy="10" r="3.5" />
          <path
            fill="var(--ginger)"
            d="M135 48C109 7 186 -11 183 39Q192 58 218 43C223 103 111 114 124 65Q126 56 135 48Z"
          />
          <path fill="var(--stripe)" d="M134 39Q111 37 123 48Q132 56 142 47Z" />
          <circle cx="148" cy="31" r="4" fill="var(--pencil)" stroke="none" />
          <path stroke="var(--pencil)" d="M153 65Q166 82 189 63" />
          <path
            stroke="var(--blue)"
            strokeWidth="6"
            d="M90 89q10-7 20 0t20 0 20 0 20 0 20 0 20 0 20 0"
          />
        </>
      )
    case 'laundry':
      return (
        <>
          <path d="M87 14Q159 32 247 10" />
          <path
            fill="var(--blue)"
            d="M145 18Q157 40 174 18L205 36 193 56 182 50 184 92Q160 97 133 91L136 49 125 54 114 34Z"
          />
          <path fill="var(--cream)" d="M163 49h14v10l-7 5-7-5Z" />
          <path stroke="var(--stripe)" strokeWidth="8" d="M136 12l-3 17M185 12l3 17" />
        </>
      )
    case 'trash':
      return (
        <>
          <path fill="var(--grass)" d="M129 33l7 56q22 8 50 0l6-58Z" />
          <path d="M148 22Q145 2 160 4T172 22" />
          <path fill="var(--grass)" d="M122 34Q118 12 197 21L200 33Z" />
          <path d="M145 48l3 29M160 48v31M177 47l-3 30" />
        </>
      )
    case 'cats':
      return (
        <>
          <circle cx="162" cy="54" r="39" fill="var(--paw)" />
          <path d="M126 38q34 2 54 49M134 29q34 3 54 51M150 19q32 6 46 47M152 46q-5 17-25 22M161 54q-4 15-28 24M169 65q-1 11-23 23M172 79C121 112 113 71 83 88" />
        </>
      )
    case 'errands':
      return (
        <g transform="rotate(-8 160 50)">
          <path fill="var(--cream)" d="M112 22H215L214 87H111Z" />
          <path stroke="var(--pencil)" d="M113 24l49 38 51-38M113 85l36-33M213 85l-37-33" />
          <path
            fill="var(--paw)"
            stroke="var(--pencil)"
            d="M162 51C144 37 142 61 162 69C183 57 177 39 162 51Z"
          />
        </g>
      )
    case 'outdoors':
      return (
        <>
          <path
            fill="var(--grass)"
            d="M163 61Q158 40 173 31Q175 4 206 8Q201 39 173 31M161 52Q127 52 120 21Q155 20 161 52"
          />
          <path fill="var(--paw)" d="M129 54L194 53 186 91Q160 97 138 91ZM127 55H197V67H127Z" />
        </>
      )
    default:
      return (
        <>
          <path fill="var(--cream)" d="M130 43L160 17 194 47 193 92H131Z" />
          <path fill="var(--paw)" d="M115 46L160 6 207 46 199 54 160 21 122 55Z" />
          <path
            fill="var(--blue)"
            stroke="var(--pencil)"
            d="M149 92L148 69C148 52 173 52 173 69V92Z"
          />
          <path stroke="var(--grass)" d="M109 87l-8-9M116 88l-2-15M210 87l6-14M218 89l10-8" />
        </>
      )
  }
}

export function CategoryArt({ name }) {
  return (
    <svg className="category-art" viewBox="0 0 288 108" aria-hidden="true">
      <g transform="translate(45 63) scale(-1 1)">
        <PawPrints />
      </g>
      <path
        stroke="var(--grass)"
        strokeWidth="6"
        opacity=".4"
        d="M102 98l26-8-11 10 43-9-17 10 45-8-16 9 37-9-12 8 31-8"
      />
      <CategoryDrawing name={name} />
    </svg>
  )
}
