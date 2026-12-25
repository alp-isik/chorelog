// Sends the mails of the app, with the SMTP_ values of .env. Without them, a PC writes the mail to
// the log, and a host (production) sends none: a link in its log would be a key for who reads that.

const nodemailer = require('nodemailer')

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, MAIL_FROM, NODE_ENV } = process.env

// The port where the connection is encrypted from its first byte. On the others it starts plain.
const TLS_PORT = 465
const port = Number(SMTP_PORT || 587)

const transport = SMTP_HOST
  ? nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: port === TLS_PORT,
      // No mail goes out in plain text, also when the server offers nothing else.
      requireTLS: true,
      auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
    })
  : null

const canSendMail = transport !== null || NODE_ENV !== 'production'

// text: plain text only. It needs no pictures and no second version, and every mail app shows it.
async function sendMail({ to, subject, text }) {
  if (transport) {
    await transport.sendMail({ from: MAIL_FROM, to, subject, text })
    return
  }
  if (canSendMail) {
    console.log(
      `No mail settings, so this mail is only here.\nTo: ${to}\nSubject: ${subject}\n\n${text}`,
    )
  }
}

module.exports = { canSendMail, sendMail }
