require('dotenv').config({ quiet: true })

// Stop at startup with a clear message instead of failing later with a
// confusing one. DB_PASSWORD is not listed because it may be empty.
const required = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET', 'JWT_EXPIRES_IN']
const missing = required.filter((name) => !process.env[name])

if (missing.length > 0) {
  throw new Error(`Missing in .env: ${missing.join(', ')}. See .env.example.`)
}

// The mails: all of these, or none. The link in a mail needs the address of the app.
const mailSettings = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD', 'MAIL_FROM']
const missingForMail = [...mailSettings, 'APP_URL'].filter((name) => !process.env[name])
if (mailSettings.some((name) => process.env[name]) && missingForMail.length > 0) {
  throw new Error(`The mails also need, in .env: ${missingForMail.join(', ')}. See .env.example.`)
}

if (process.env.APP_URL && !/^https?:\/\/[^/]+\/?$/.test(process.env.APP_URL)) {
  throw new Error('APP_URL in .env must be an address like https://chorelog.example.')
}

// Express reads "true" as "trust every proxy", and then anybody can fake an address.
if (process.env.TRUST_PROXY && !/^\d+$/.test(process.env.TRUST_PROXY)) {
  throw new Error('TRUST_PROXY in .env must be a number of proxies, like 1. See .env.example.')
}
