// Reads .env and checks its values, so a wrong one stops the start with a clear message.

require('dotenv').config({ quiet: true })

// Not DB_PASSWORD: it may be empty.
const required = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET']
const missing = required.filter((name) => !process.env[name])

if (missing.length > 0) {
  throw new Error(`Missing in .env: ${missing.join(', ')}. See .env.example.`)
}

// Who guesses the secret can log in as anybody. 32 bytes is as long as the signature (HS256).
const MIN_SECRET_BYTES = 32
if (Buffer.byteLength(process.env.JWT_SECRET) < MIN_SECRET_BYTES) {
  throw new Error(
    `JWT_SECRET in .env is too short: it needs ${MIN_SECRET_BYTES} characters or more. .env.example has a command that makes one.`,
  )
}

// The mails: all of these, or none. The link in a mail needs the address of the app.
const mailSettings = ['MAIL_API_KEY', 'MAIL_PROJECT_ID', 'MAIL_FROM']
const missingForMail = [...mailSettings, 'APP_URL'].filter((name) => !process.env[name])
if (mailSettings.some((name) => process.env[name]) && missingForMail.length > 0) {
  throw new Error(`The mails also need, in .env: ${missingForMail.join(', ')}. See .env.example.`)
}

if (process.env.MAIL_FROM && !/^[^<>"]+ <[^\s<>@]+@[^\s<>@]+>$/.test(process.env.MAIL_FROM)) {
  throw new Error(
    'MAIL_FROM in .env must be a name and an email, like ChoreLog <hello@chorelog.example>.',
  )
}

// A domain, and maybe a path. The path has only letters, digits, "-" and "_".
if (process.env.APP_URL && !/^https?:\/\/[^/?#\s]+(\/[\w-]+)*\/?$/.test(process.env.APP_URL)) {
  throw new Error(
    'APP_URL in .env must be an address like https://chorelog.example or https://alp.example/chorelog.',
  )
}

// Express reads "true" as "trust every proxy", and then anybody can fake an address.
if (process.env.TRUST_PROXY && !/^\d+$/.test(process.env.TRUST_PROXY)) {
  throw new Error('TRUST_PROXY in .env must be a number of proxies, like 1. See .env.example.')
}
