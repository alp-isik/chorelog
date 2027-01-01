// The parts of the privacy page that no code knows: whoever puts ChoreLog online fills them in
// here, and nowhere else. null: not decided yet. Then the page shows a gap, and the image for a
// host does not build (scripts/check-privacy.js).

export const PRIVACY_FACTS = {
  // Who runs this ChoreLog, with an email for questions: "Nora Hansen, hello@chorelog.example".
  contact: null,
  // The company that has the server and the database, with the country:
  // "Hostly, in the Netherlands".
  host: null,
  // The company that sends the mails, with the country.
  mailService: null,
  // The lowest age for an account, in years, as a text: "13".
  lowestAge: null,
}

export function openFacts() {
  return Object.keys(PRIVACY_FACTS).filter((name) => PRIVACY_FACTS[name] === null)
}
