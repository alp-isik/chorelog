// "Forgot your password?": the mail with a link, and the new password. No mail leaves the PC: the
// mail server is a fake one.

// Jest lets the fake read these only when their names start with "mock".
const mockSent = []
let mockMailServerIsDown = false
jest.mock('nodemailer', () => ({
  createTransport: jest.fn(() => ({
    sendMail: async (mail) => {
      if (mockMailServerIsDown) {
        throw Object.assign(new Error(`Rejected: ${mail.to}`), { code: 'EENVELOPE' })
      }
      mockSent.push(mail)
    },
  })),
}))

const APP_URL = 'https://chorelog.example'
Object.assign(process.env, {
  SMTP_HOST: 'smtp.example.com',
  SMTP_USER: 'chorelog',
  SMTP_PASSWORD: 'a-made-up-key',
  MAIL_FROM: 'ChoreLog <hello@chorelog.example>',
  APP_URL,
})

const nodemailer = require('nodemailer')
const { app, request, as, loginOf, newAccount, newMemberOf, newUser } = require('./helpers')
const { User } = require('../models')
const { sendResetLink } = require('../services/passwordReset')

const LINK = new RegExp(`^${APP_URL}/new-password#(\\S+)$`, 'm')
const USED = 'This link was used already, or it is too old.'
const NEW = 'a-new-password'

const ask = (email) => request(app).post('/api/auth/forgot-password').send({ email })
const check = (token) => request(app).post('/api/auth/reset-link').send({ token })
const reset = (token, newPassword = NEW) =>
  request(app).post('/api/auth/reset-password').send({ token, newPassword })
const login = (email, password) => request(app).post('/api/auth/login').send({ email, password })

// The token in the link of the mail that this email got last.
const tokenFor = (email) => mockSent.findLast((mail) => mail.to === email).text.match(LINK)[1]

async function mailedToken(email) {
  await sendResetLink(email)
  return tokenFor(email)
}

async function waitFor(isDone) {
  while (!isDone()) {
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

beforeEach(() => {
  mockSent.length = 0
  mockMailServerIsDown = false
})

describe('the mail', () => {
  test('goes only to an account, and the answer is the same for every email', async () => {
    const user = await newAccount()

    const withNone = await ask('nobody-has-this@test.com')
    const withAccount = await ask(` ${user.email.toUpperCase()} `)

    expect(withAccount.status).toBe(202)
    expect(withNone.status).toBe(202)
    expect(withNone.body).toEqual(withAccount.body)
    await waitFor(() => mockSent.length > 0)
    expect(mockSent.map(({ to }) => to)).toEqual([user.email])
    expect(mockSent[0].from).toBe('ChoreLog <hello@chorelog.example>')
    expect(mockSent[0].text).toMatch(LINK)
    expect(mockSent[0].text).toContain('works once, for 30 minutes')
  })

  // The time it takes would tell that there is an account.
  test('is not waited for by the answer', async () => {
    const user = await newAccount()
    let finish
    const search = jest
      .spyOn(User, 'update')
      .mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)))

    expect((await ask(user.email)).status).toBe(202)

    await waitFor(() => finish)
    finish([0])
    search.mockRestore()
  })

  test('is sent over an encrypted connection only', () => {
    expect(nodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ host: 'smtp.example.com', port: 587, requireTLS: true }),
    )
  })

  test('has no name in it: someone else can have made the account, with a text as name', async () => {
    const user = await newAccount('WinAPrize')
    await sendResetLink(user.email)

    expect(mockSent[0].text + mockSent[0].subject).not.toContain('WinAPrize')
  })

  test('does not go to a deleted account, to an email with other accents, or into a trial', async () => {
    const deleted = await newAccount()
    await as(deleted).delete('/api/auth/me').send({ currentPassword: deleted.password })
    const user = await newAccount('accent')
    const trial = await request(app).post('/api/auth/trial').send({ timeZone: 'Europe/Oslo' })
    const visitor = await as(loginOf(trial)).get('/api/auth/me')

    const { email: deletedEmail } = await User.findByPk(deleted.id)
    for (const email of [
      deleted.email,
      deletedEmail,
      user.email.replace('accent', 'áccent'),
      visitor.body.user.email,
    ]) {
      await sendResetLink(email)
    }

    expect(mockSent).toEqual([])
  })

  test('a mail server that is down does not show in the answer, and the log has no email', async () => {
    const user = await newAccount()
    const log = jest.spyOn(console, 'error').mockImplementation(() => {})
    mockMailServerIsDown = true

    expect((await ask(user.email)).status).toBe(202)

    await waitFor(() => log.mock.calls.length > 0)
    expect(log.mock.calls).toEqual([['Could not send a link for a new password:', 'EENVELOPE']])
    log.mockRestore()
  })

  test('an email that is not a text, or no email, gives 400', async () => {
    for (const email of [undefined, '', '  ', ['a@test.com'], { a: 1 }]) {
      const res = await ask(email)

      expect(res.status).toBe(400)
      expect(res.body.error).toBe('Your email is required.')
    }
  })
})

describe('the link', () => {
  test('sets a new password, once, and logs in this phone only', async () => {
    const user = await newUser()
    const token = await mailedToken(user.email)
    expect((await check(token)).status).toBe(204)
    expect((await check(token)).status).toBe(204)

    const res = await reset(token)

    expect(res.status).toBe(200)
    expect(res.body.user).toEqual({
      id: user.id,
      username: 'tester',
      role: 'owner',
      groupId: user.groupId,
    })
    expect((await as(loginOf(res)).get('/api/auth/me')).status).toBe(200)
    expect((await as(user).get('/api/auth/me')).status).toBe(401)
    expect((await login(user.email, user.password)).status).toBe(401)
    expect((await login(user.email, NEW)).status).toBe(200)

    for (const again of [await check(token), await reset(token, 'another-password')]) {
      expect(again.status).toBe(410)
      expect(again.body.error).toBe(USED)
    }
    expect((await login(user.email, NEW)).status).toBe(200)
  })

  test('works for 30 minutes', async () => {
    const user = await newAccount()
    const token = await mailedToken(user.email)
    const now = Date.now()
    const minutesLater = (minutes) =>
      User.update(
        { resetEndsAt: new Date(now + (30 - minutes) * 60_000) },
        { where: { id: user.id } },
      )

    const { resetEndsAt } = await User.findByPk(user.id)
    expect(Math.abs(resetEndsAt - (now + 30 * 60_000))).toBeLessThan(5000)
    await minutesLater(29)
    expect((await check(token)).status).toBe(204)
    await minutesLater(31)
    expect((await check(token)).status).toBe(410)
    expect((await reset(token)).status).toBe(410)
    expect((await login(user.email, user.password)).status).toBe(200)
  })

  test('two tries at the same moment: one wins', async () => {
    const user = await newAccount()
    const token = await mailedToken(user.email)

    const answers = await Promise.all([
      reset(token, 'password-one'),
      reset(token, 'password-two'),
      reset(token, 'password-three'),
    ])

    expect(answers.map(({ status }) => status).sort()).toEqual([200, 410, 410])
  })

  test('a newer one takes its place', async () => {
    const user = await newAccount()
    const first = await mailedToken(user.email)
    const second = await mailedToken(user.email)

    expect((await reset(first)).status).toBe(410)
    expect((await reset(second)).status).toBe(200)
  })

  test('is only in the mail: the database has a hash, and no answer has it', async () => {
    const user = await newMemberOf(await newUser())
    const token = await mailedToken(user.email)

    const row = await User.scope('withPassword').findByPk(user.id)
    expect(row.resetTokenHash).toMatch(/^[0-9a-f]{64}$/)
    expect((await check(row.resetTokenHash)).status).toBe(410)
    for (const path of ['/api/auth/me', '/api/group']) {
      const text = JSON.stringify((await as(user).get(path)).body)
      expect(text).not.toContain('resetTokenHash')
      expect(text).not.toContain(token)
    }
  })

  test('stops with a new password, a new email and the delete of the account', async () => {
    const changes = [
      (user) =>
        as(user)
          .patch('/api/auth/password')
          .send({ currentPassword: user.password, newPassword: 'changed-in-settings' }),
      (user) =>
        as(user)
          .patch('/api/auth/email')
          .send({ currentPassword: user.password, email: `new-${user.email}` }),
      (user) => as(user).delete('/api/auth/me').send({ currentPassword: user.password }),
    ]
    for (const change of changes) {
      const user = await newAccount()
      const token = await mailedToken(user.email)

      expect((await change(user)).status).toBeLessThan(300)

      expect((await reset(token)).status).toBe(410)
    }
  })

  test('a password that is too short or too long is refused, and the link stays good', async () => {
    const user = await newAccount()
    const token = await mailedToken(user.email)

    for (const password of ['short', 'x'.repeat(73), null, ['a-list-of-text']]) {
      expect((await reset(token, password)).status).toBe(400)
    }
    expect((await reset(token)).status).toBe(200)
  })

  test('a token that is no token gives 410', async () => {
    for (const token of [undefined, '', 'x', 5, null, ['a'], { a: 1 }, 'ş'.repeat(5000)]) {
      expect((await check(token)).status).toBe(410)
      expect((await reset(token)).status).toBe(410)
    }
  })
})

describe('without mail settings', () => {
  const NO_MAIL = { SMTP_HOST: '', SMTP_USER: '', SMTP_PASSWORD: '', MAIL_FROM: '' }

  function mailOn(NODE_ENV) {
    const before = { ...process.env }
    Object.assign(process.env, NO_MAIL, { NODE_ENV })
    let mail
    jest.isolateModules(() => {
      mail = require('../utils/mail')
    })
    Object.assign(process.env, before)
    return mail
  }

  test('a PC writes the mail to the log, and a host never does', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {})
    const mail = { to: 'nora@test.com', subject: 'Hello', text: 'the link' }

    const host = mailOn('production')
    await host.sendMail(mail)
    expect(host.canSendMail).toBe(false)
    expect(log).not.toHaveBeenCalled()

    const pc = mailOn('development')
    await pc.sendMail(mail)
    expect(pc.canSendMail).toBe(true)
    expect(log.mock.calls[0][0]).toContain('the link')
    log.mockRestore()
  })
})
