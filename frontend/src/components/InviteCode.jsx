// The invite code on a sticky note, with a button that copies it.

import CopyButton from './CopyButton'

export default function InviteCode({ code }) {
  return (
    <div>
      <p className="inline-block max-w-full -rotate-1 break-all rounded-sm bg-sticky px-5 py-3 font-marker text-3xl font-bold min-[360px]:text-4xl tracking-[0.15em] text-on-sticky">
        {code}
      </p>
      <CopyButton
        text={code}
        label="Copy the code"
        failedLabel="Can't copy here. Write the code down."
        className="mt-4 block"
      />
    </div>
  )
}
