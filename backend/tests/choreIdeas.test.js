// The API knows for which chores the app has ideas (data/choreIdeas.js). The ideas are in
// the app, so this compares the two.
const { execFileSync } = require('node:child_process')
const { readFileSync } = require('node:fs')
const path = require('node:path')
const { hasIdeas } = require('../data/choreIdeas')

const APP_FOLDER = path.join(__dirname, '../../frontend/src/logsheet')

// The file of the app is an ES module, which Jest can't load here: a small Node process
// asks it. The app imports its files without ".js", which only its build understands, so
// the process adds it.
function appHasIdeas(names) {
  const script = `
    import { registerHooks } from 'node:module'
    const hasNoEnding = (name) => name.startsWith('.') && !name.endsWith('.js')
    registerHooks({
      resolve: (name, context, next) => next(hasNoEnding(name) ? name + '.js' : name, context),
    })
    const { ideasForChore } = await import('./ideas.js')
    const names = JSON.parse(process.argv[1])
    console.log(JSON.stringify(names.map((name) => ideasForChore(name).length > 0)))`
  const args = ['--input-type=module', '--eval', script, JSON.stringify(names)]
  return JSON.parse(execFileSync(process.execPath, args, { cwd: APP_FOLDER, encoding: 'utf8' }))
}

test('the API and the app have ideas for the same chores', () => {
  // Every text in the file of the app: its words are there, also one that is new.
  const texts = readFileSync(path.join(APP_FOLDER, 'ideas.js'), 'utf8').match(/'[^'\n]+'/g)
  const chores = ['Gym time', 'LUNCH!', 'Lage frokost', 'Gymnastics', 'Vacuum', 'Make dinner']
  const names = [...chores, ...texts.map((text) => text.slice(1, -1))]

  const fromApp = appHasIdeas(names)

  expect(names.filter(hasIdeas)).toEqual(names.filter((_, index) => fromApp[index]))
  expect(chores.filter(hasIdeas)).toEqual(['Gym time', 'LUNCH!', 'Lage frokost'])
})
