// A small drawing in code for each chore category, in the colors of src/art/drawings.css.

import '../art/drawings.css'
import PawPrints from '../art/PawPrints'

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
    <svg className="drawing category-art" viewBox="0 0 288 108" aria-hidden="true">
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
