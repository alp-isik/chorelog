// The cat's tracks: two paw prints, drawn by the podium and the chore
// category drawings.

export default function PawPrints() {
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
