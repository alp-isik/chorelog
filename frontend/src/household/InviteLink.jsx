// The join link for an invite code, as a QR code to scan with a phone
// camera, and as text to copy. The link opens the join page with the code
// in its field.

import { lazy, Suspense } from 'react'
import { useHref } from 'react-router'
import CopyButton from '../components/CopyButton'
import { joinPath } from '../joinLink'

// Loaded only when it shows: the QR maker is about a tenth of the app's
// script, and only admins see a QR code.
const QrCode = lazy(() => import('./QrCode'))

const QR_SIZE = 'block aspect-square w-52 max-w-full rounded-lg'

export default function InviteLink({ code }) {
  // useHref adds the folder the app is served from, if it has one.
  const link = window.location.origin + useHref(joinPath(code))

  return (
    <div>
      {/* An empty card of the same size until the QR code is loaded, so
          nothing under it moves. */}
      <Suspense fallback={<div className={`${QR_SIZE} bg-qr-light`} />}>
        <QrCode text={link} label="QR code for the invite link" className={QR_SIZE} />
      </Suspense>
      <p className="mt-3 text-sm break-all text-muted select-all">{link}</p>
      {/* A new link starts with a fresh "Copy" button. */}
      <CopyButton
        key={link}
        text={link}
        label="Copy the link"
        failedLabel="Can't copy here. Select the link above."
        className="mt-3 block"
      />
    </div>
  )
}
