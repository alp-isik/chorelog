// What an invite says, on a sticky note: on the pages to log in and to make an account, and on the
// page of an invite. The room for a long name is there from the start, so nothing under it jumps
// when the name comes.

// children: the words, in one element of the page (a paragraph or the heading).
export default function InviteNote({ children }) {
  return (
    <div className="flex min-h-24 -rotate-1 items-center rounded-sm bg-sticky px-5 py-4 font-marker text-2xl leading-tight font-bold text-on-sticky *:min-w-0 *:text-balance *:break-words">
      {children}
    </div>
  )
}
