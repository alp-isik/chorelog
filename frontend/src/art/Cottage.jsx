// A small cottage for the household: in the sun by day, with lit windows
// and the moon at night.

import './drawings.css'

export default function Cottage() {
  return (
    <svg className="drawing cottage" viewBox="0 0 170 112" aria-hidden="true">
      <g className="day-only" stroke="var(--glint)" strokeWidth="4">
        <path d="M18 36l9 4M20 18l9 9M36 8l3 11" />
      </g>
      <g className="night-only">
        <path
          fill="var(--glint)"
          stroke="none"
          d="M30 10C12 7 9 37 30 36Q35 35 37 30C23 33 20 17 30 10"
        />
        <path stroke="var(--glint)" strokeWidth="3" d="M150 12v10M145 17h10M14 52v8M10 56h8" />
      </g>
      <path
        stroke="var(--paw)"
        strokeWidth="5"
        opacity=".35"
        d="M22 106l26-5-11 6 36-5-15 6 44-5-21 6 40-5-17 6 34-5"
      />
      <path stroke="var(--grass)" d="M20 100l6 5M27 90l4 15M36 103l5-8" />
      {/* Chimney and smoke, behind the roof. */}
      <path stroke="var(--smoke)" strokeWidth="3" d="M115 10q-8-5-2-10M124 16q-8-7 1-12q7-3 9 3" />
      <path fill="var(--stripe)" d="M104 50V24Q110 22 116 24V54" />
      <path fill="var(--cream)" d="M46 58L45 102Q82 104 120 102L119 58" />
      <path
        fill="var(--paw)"
        d="M34 63Q56 40 82 18Q106 40 131 63Q126 68 118 62Q100 64 82 62Q63 64 46 62Q39 68 34 63Z"
      />
      <path d="M62 50q20 3 40 0" strokeWidth="2.6" stroke="var(--stripe)" />
      <path fill="var(--blue)" d="M73 102V82Q73 73 82 73Q91 73 91 82V102" />
      <circle cx="87" cy="89" r="1.6" fill="var(--pencil)" stroke="none" />
      <path fill="var(--window)" d="M52 72H66V86H52ZM98 72H112V86H98Z" />
      <path d="M59 72V86M52 79H66M105 72V86M98 79H112" strokeWidth="2.6" />
      <path
        fill="var(--grass)"
        d="M118 103Q110 92 120 87Q122 76 133 80Q140 72 148 81Q160 83 155 94Q160 102 150 104Z"
      />
      <path d="M128 92q4-4 8 0M142 88q3-3 6 1" strokeWidth="2.6" />
    </svg>
  )
}
