// The join link as a QR code to scan with a phone camera, and as text,
// folded away behind a "Show QR code" button. The link opens the join page
// with the code in its field.

import { lazy, Suspense, useId, useState } from 'react'

// Loaded only when it shows: the QR maker is about a tenth of the app's
// script, and only admins see a QR code.
const QrCode = lazy(() => import('./QrCode'))

const QR_SIZE = 'block aspect-square w-52 max-w-full rounded-lg'

export default function InviteQr({ link }) {
  const [open, setOpen] = useState(false)
  const panelId = useId()

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={() => setOpen((isOpen) => !isOpen)}
        aria-expanded={open}
        aria-controls={panelId}
        className="button-outline"
      >
        {open ? 'Hide QR code' : 'Show QR code'}
      </button>
      <div id={panelId}>
        {open && (
          <>
            <p className="mt-3 text-muted">
              They scan it with a phone camera. It opens ChoreLog with the code filled in.
            </p>
            {/* An empty card of the same size until the QR code is loaded, so
                nothing under it moves. */}
            <Suspense fallback={<div className={`mt-3 ${QR_SIZE} bg-qr-light`} />}>
              <QrCode
                text={link}
                label="QR code for the invite link"
                className={`mt-3 ${QR_SIZE}`}
              />
            </Suspense>
            <p className="mt-3 text-sm break-all text-muted select-all">{link}</p>
          </>
        )}
      </div>
    </div>
  )
}
