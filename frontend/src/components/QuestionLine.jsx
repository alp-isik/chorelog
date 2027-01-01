// A question and its answer in one line, like "Have an account? Log in". The answer is a PageLink,
// or a button that looks like one. On a narrow screen it goes under the question.

// id: for an answer that does not say enough without the question (aria-describedby).
export default function QuestionLine({ id, question, children }) {
  return (
    <p className="flex flex-wrap items-center gap-x-3 text-lg">
      <span id={id}>{question}</span>
      {children}
    </p>
  )
}
