// Sends the mails of the app, through the web API of Scaleway Transactional Email, with the MAIL_
// values of .env. Without them, a PC writes the mail to the log, and a host (production) sends none:
// a link in its log would be a key for who reads that.

const { MAIL_API_KEY, MAIL_PROJECT_ID, MAIL_FROM, NODE_ENV } = process.env

// In the code and not in .env: whoever changes this address gets the key and every link. Paris is the
// only region that the service has.
const MAIL_API = 'https://api.scaleway.com/transactional-email/v1alpha1/regions/fr-par/emails'
const TIME_LIMIT_MS = 10_000

const canSendMail = Boolean(MAIL_API_KEY) || NODE_ENV !== 'production'

// "ChoreLog <hello@chorelog.example>", as config/env.js checked.
function senderOf(mailFrom) {
  const [name, email] = mailFrom.slice(0, -1).split(' <')
  return { name, email }
}

// The code is all that a log may say: the answer of the service can hold the email and the link.
function mailError(code) {
  return Object.assign(new Error(`The mail service did not take the mail: ${code}`), { code })
}

function codeOfFailedRequest(error) {
  if (error.name === 'TimeoutError') {
    return 'MAIL_TIMEOUT'
  }
  return error.cause?.code ?? 'MAIL_NO_ANSWER'
}

async function sendByService({ to, subject, text }) {
  let response
  try {
    response = await fetch(MAIL_API, {
      method: 'POST',
      headers: { 'X-Auth-Token': MAIL_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: senderOf(MAIL_FROM),
        to: [{ email: to }],
        subject,
        text,
        project_id: MAIL_PROJECT_ID,
      }),
      // fetch would send the key along to the new address.
      redirect: 'manual',
      signal: AbortSignal.timeout(TIME_LIMIT_MS),
    })
  } catch (error) {
    throw mailError(codeOfFailedRequest(error))
  }

  if (!response.ok) {
    throw mailError(`MAIL_${response.status}`)
  }
}

// text: plain text only. It needs no pictures and no second version, and every mail app shows it.
// subject: 10 characters or more, or the service refuses it.
async function sendMail(mail) {
  if (MAIL_API_KEY) {
    await sendByService(mail)
    return
  }
  if (canSendMail) {
    console.log(
      `No mail settings, so this mail is only here.\nTo: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}`,
    )
  }
}

module.exports = { canSendMail, sendMail }
