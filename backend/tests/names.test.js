// What a name can be: of a person, a household, a chore, a category, and on a list
// (utils/names.js).
const { newAccount, newUser, as, createChore } = require('./helpers')
const { Chore } = require('../models')

let owner
let gym

beforeAll(async () => {
  owner = await newUser('owner')
  gym = await createChore(owner, {
    name: 'Gym',
    hasOptions: true,
    options: [{ label: 'Push', points: 1 }],
  })
})

// Each place that takes a name: saves it and gives the answer, and the name as it was saved.
const PLACES = {
  Username: async (name) => {
    const res = await as(owner).patch('/api/auth/me').send({ username: name })
    return { res, saved: res.body.user?.username }
  },
  'Household name': async (name) => {
    const res = await as(owner).patch('/api/household').send({ name })
    return { res, saved: res.body.household?.name }
  },
  'Chore name': async (name) => {
    const res = await as(owner).post('/api/chores').send({ name, basePoints: 1 })
    return { res, saved: res.body.chore?.name }
  },
  'Category name': async (name) => {
    const home = await newUser('tidy')
    const res = await as(home).post('/api/categories').send({ name })
    return { res, saved: res.body.category?.name }
  },
  'Option name': async (name) => {
    const res = await as(owner)
      .post(`/api/chores/${gym.id}/options`)
      .send({ label: name, points: 1 })
    return { res, saved: res.body.option?.label }
  },
}

const FAMILY = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}'
const ENGLAND = '\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}'
const GOOD_NAMES = [
  'Işık',
  'Zoë',
  '李',
  'محمد علی',
  'שרה',
  'नमस्ते',
  'می\u200Cخواهم', // Persian, with the joiner that it needs
  `Family ${FAMILY}`,
  FAMILY,
  '\u{1F1F3}\u{1F1F4}',
  ENGLAND,
  '\u2764\uFE0F',
  '7',
  '?',
  "O'Neil-Çelik",
]

describe.each(Object.keys(PLACES))('%s', (label) => {
  const save = PLACES[label]

  test('keeps letters of every language, emoji and flags as they are', async () => {
    for (const name of GOOD_NAMES) {
      const { res, saved } = await save(name)
      expect([name, res.body.error]).toEqual([name, undefined])
      expect(saved).toBe(name)
    }
  })

  test('is saved without what nobody can see: controls, direction marks, spaces with no width', async () => {
    const { res, saved } = await save(' \u202Eab\u0007c\u2066d\u200Be\u200F\n\tf\uD800\uFEFF ')

    expect(res.status).toBeLessThan(300)
    expect(saved).toBe('abcde f')
  })

  test('needs a character that people can see', async () => {
    for (const name of ['\u200B', '\u202E\u2066', '\u0000', '\n']) {
      expect((await save(name)).res.body.error).toBe(`${label} can't be blank.`)
    }
    // A joiner, a Hangul filler, an empty Braille letter, an accent with no letter.
    for (const name of ['\u200D', '\u3164', '\u2800 \u2800', '\u0301']) {
      const { res } = await save(name)
      expect(res.status).toBe(400)
      expect(res.body.error).toBe(`${label} needs a character that people can see.`)
    }
  })
})

test('a new account and a new household follow the same rule', async () => {
  const account = await newAccount('new')
  const register = await as(account)
    .post('/api/auth/register')
    .send({ username: '\u3164', email: 'hidden@test.com', password: 'test1234' })
  const household = await as(account).post('/api/household').send({ name: '\u200D' })

  expect(register.status).toBe(400)
  expect(register.body.error).toBe('Username needs a character that people can see.')
  expect(household.status).toBe(400)
})

test('a chore from before this rule keeps its name, and the rest of it can change', async () => {
  const old = await createChore(owner, { name: 'Old', basePoints: 1 })
  await Chore.sequelize.query('UPDATE chores SET name = ?, description = ? WHERE id = ?', {
    replacements: ['\u3164', 'y'.repeat(9000), old.id],
  })

  const res = await as(owner).patch(`/api/chores/${old.id}`).send({ basePoints: 5 })

  expect(res.status).toBe(200)
  expect(res.body.chore).toMatchObject({ name: '\u3164', basePoints: 5 })
})

test('two names on a list that look the same are the same', async () => {
  const again = await as(owner)
    .post(`/api/chores/${gym.id}/options`)
    .send({ label: 'Pu\u200Bsh', points: 1 })
  const newList = await as(owner)
    .post('/api/chores')
    .send({
      name: 'Bins',
      hasOptions: true,
      options: [
        { label: 'Paper', points: 1 },
        { label: '\u202Epaper', points: 1 },
      ],
    })

  expect(again.body.error).toBe('"Push" is on the list already.')
  expect(newList.body.error).toBe('"paper" is on the list already.')
})
