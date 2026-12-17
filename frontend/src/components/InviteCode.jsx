// The invite code on a sticky note, with a button that copies it. children:
// more buttons for the same row, like "Copy the link".

import CopyButton from './CopyButton'

export default function InviteCode({ code, children }) {
  return (
    <div>
      <p className="inline-block max-w-full -rotate-1 break-all rounded-sm bg-sticky px-5 py-3 font-marker text-3xl font-bold min-[360px]:text-4xl tracking-[0.15em] text-on-sticky">
        {code}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <CopyButton
          text={code}
          label="Copy the code"
          failedLabel="Can't copy here. Write the code down."
        />
        {children}
      </div>
    </div>
  )
}
