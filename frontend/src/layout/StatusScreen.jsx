// A full-page message, for loading and for "the API does not answer".

export default function StatusScreen({ message, children }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 wide:text-center">
      <p className="font-marker text-2xl" role="status">
        {message}
      </p>
      {children}
    </main>
  )
}
