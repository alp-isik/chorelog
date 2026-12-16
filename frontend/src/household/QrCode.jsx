// A QR code of a text, drawn as SVG. label is what a screen reader says for it.
// Dark squares on a light card in both modes (qr-dark and qr-light in
// index.css): not every phone camera reads a light code on a dark card.

import { useMemo } from 'react'
import QRCode from 'qrcode'

// The empty edge around a QR code, in squares. The QR standard asks for 4,
// so a camera finds where the code starts.
const QUIET_ZONE = 4

// How many squares wide the code is with its edge, and one SVG path that
// draws every dark square, row by row.
function drawQr(text) {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' })
  let path = ''
  for (let row = 0; row < modules.size; row += 1) {
    for (let column = 0; column < modules.size; column += 1) {
      if (modules.get(row, column)) {
        // A square of 1 by 1, from its top left corner.
        path += `M${column + QUIET_ZONE} ${row + QUIET_ZONE}h1v1h-1z`
      }
    }
  }
  return { width: modules.size + 2 * QUIET_ZONE, path }
}

export default function QrCode({ text, label, className }) {
  const qr = useMemo(() => drawQr(text), [text])

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${qr.width} ${qr.width}`}
      shapeRendering="crispEdges"
      className={className}
    >
      <rect width={qr.width} height={qr.width} className="fill-qr-light" />
      <path d={qr.path} className="fill-qr-dark" />
    </svg>
  )
}
