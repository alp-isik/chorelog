# Understand the app

One tap on **Log**, from the finger to the row in MySQL and back to the points on the screen.
The rest of the app takes the same road, with fewer tricks on the way. About 20 minutes.
The code on this page fills itself from the real files. Each block links to its lines, but you need no other file.

```text
THE PHONE (React)                             THE SERVER (Express)

 1  the tap            ChoreRow
 2  does it count?     useRowLog
 3  an id, kept first  sendLog
 4  the check fills    waitingLogs
 5  the request        request.js
    POST /api/tasks/3/complete  ----------->   6  own site only     app.js, ownSite.js
                                               7  who are you?      auth.js
                                               8  sent before?      completion.js
                                               9  is it a real log? logInput.js
                                              10  INSERT, only once completion.js > MySQL
11  no answer? ask     sendLog  <-----------      201 { completion, sameDay }
12  load again         ChoresPage, useFetch
    GET /api/group/points  ---------------->  13  add up, times points  scoreboard.js
14  the bar grows      PointsBar  <---------      { members: [...] }
```

Four words first. The API has more general names than the app: a chore is a `task`, a log is a `completion`, a household is a `group`. And the points of a chore are its `basePoints`.

## 1. The finger lands on the round check

Every chore in the list is a `ChoreRow`. That is a React **component**: a function that gets data in and gives back what to show, a bit like an EJS template. A tap on its round check runs the function below, from `useChoreRow`: the small rows under each room use it too.

Some chores need a question first, such as "What was it?" for a dinner: those open a sheet, a panel over the page. `withFields: false` is for a tap on the check. A chore that is done in the bathroom asks "Which bathroom?" there, when the home has two and the row is not under one of them. The three dots in the row open the same sheet with `true`: then the fields for the day, the amount and the note are open at once, or for a chore of the whole home, the floors and rooms stand on top. All others log at once, with an empty body: no amount means 1, no time means now, and no rooms means the whole home. Under a room, the body has that room, and in "Your usual" the rooms that you did the last time. `notLogged` is a log from before that never got an answer, and `isSilent` says that it waits for another room: then the tap only shows its words. Keep both in mind, they come back in step 11.

<!-- code: frontend/src/chores/useChoreRow.js | from: function handleCheckTap() { -->
`frontend/src/chores/useChoreRow.js`: [lines 78 to 88](../frontend/src/chores/useChoreRow.js#L78-L88)

```js
function handleCheckTap() {
  if (opensSheet) {
    openSheet({ withFields: false })
  } else if (isSilent) {
    setAskedFor(notLogged.body)
  } else if (notLogged) {
    rowLog.logNow(notLogged.body)
  } else {
    rowLog.logNow(hereRooms ? { roomIds: hereRooms.map(({ id }) => id) } : {})
  }
}
```
<!-- /code -->

## 2. Does this tap count?

Thumbs are quick. While a log is on its way, and for one second after it is saved, a tap does nothing. Each such tap starts that second again, because ten quick ones can take longer. A chore can be done twice a day, so the check is soon ready for the next log. Without the pause, an impatient thumb that still taps when the answer comes would do the dishes twice. `staysOpen` is for a tap on a kind of dinner in the log sheet, which has no such pause.

`logNow` lives in `useRowLog`, a **hook**: a function whose name starts with `use`, which gives a component a memory. React calls the component again for every redraw, and its normal variables start from zero each time, like the ones in an Express handler at each request. `changedAt` is a **ref**, the simplest memory there is: a box with one value in `.current`. A change of it draws nothing.

<!-- code: frontend/src/chores/useRowLog.js | line: const changedAt = useRef(0) | from: function isTooSoon() { | from: async function logNow(body, { staysOpen = false } = {}) { | to: const answer = await sendLog(user, task, body) -->
`frontend/src/chores/useRowLog.js`: [line 61](../frontend/src/chores/useRowLog.js#L61), [lines 82 to 88](../frontend/src/chores/useRowLog.js#L82-L88), [lines 92 to 101](../frontend/src/chores/useRowLog.js#L92-L101)

```js
const changedAt = useRef(0)
// ...
function isTooSoon() {
  if (Date.now() - changedAt.current < TAP_PAUSE_MS) {
    changedAt.current = Date.now()
    return true
  }
  return false
}
// ...
async function logNow(body, { staysOpen = false } = {}) {
  // The pause is for the check. A tap in a sheet right after Undo there is aimed.
  if (busy || (!staysOpen && isTooSoon())) {
    return null
  }

  const isTryAgain = tryAgainHasFocus()
  clearError()
  try {
    const answer = await sendLog(user, task, body)
    // ...
```
<!-- /code -->

## 3. The log gets an id, and the phone writes it down

Now the most important idea. The phone makes a random `requestId`, and keeps the log in `localStorage` **before** it sends anything. If a log of this chore still waits (`before`), the tap is a second try of that one, with the same id.

Say the phone wrote it down only after a failure: you tap, the train goes into a tunnel, you reload the page while it still waits, and nobody remembers your dishes. And without the id, the server can't tell "the same log again" from "the dishes, a second time today".

<!-- code: frontend/src/chores/sendLog.js | from: const log = { | to: const answer = await postLog(task, log) -->
`frontend/src/chores/sendLog.js`: [lines 35 to 46](../frontend/src/chores/sendLog.js#L35-L46)

```js
const log = {
  requestId: before?.requestId ?? newRequestId(),
  body,
  tappedAt: firstTapOf(before, body, timeZone),
  sentAt: Date.now(),
  reason: before?.reason ?? null,
}

keepWaiting(user.id, task.id, log)
sendingHere.add(log.requestId)
try {
  const answer = await postLog(task, log)
  // ...
```
<!-- /code -->

## 4. The check fills, before anything is sent

`keepWaiting` does more than write. It also tells everybody who listens, like `emit` on a Node `EventEmitter`. Each row listens (with a hook of React, in [notLogged.js](../frontend/src/chores/notLogged.js)), sees that its chore is on its way, and draws a filled check.

So no "is loading" flag can be wrong: the list of waiting logs is the truth, and the screen shows it. A chore can stand on the page twice, under "Your usual" and in its category. Both rows fill, also in a second tab.

<!-- code: frontend/src/chores/waitingLogs.js | from: export function keepWaiting(userId, taskId, log) { -->
`frontend/src/chores/waitingLogs.js`: [lines 79 to 84](../frontend/src/chores/waitingLogs.js#L79-L84)

```js
export function keepWaiting(userId, taskId, log) {
  waiting.set(userId, { ...waitingOf(userId), [taskId]: log })
  // JSON leaves out what is undefined, so a forgotten log is not on the phone any more.
  keepOnPhone(ON_PHONE, userId, waitingOf(userId))
  tellListeners()
}
```
<!-- /code -->

## 5. The request leaves, with a stopwatch

Every call of the app goes through `apiRequest`. `fetch` itself can wait for minutes on a bad connection, so a timer stops it after 15 seconds. No answer becomes an error with status `0`.

Read that as "I don't know", never as "it failed". The server may have saved the log a second before the connection died.

<!-- code: frontend/src/api/request.js | from: const stop = new AbortController() | to: throw new ApiError(0, "Can't reach ChoreLog. -->
`frontend/src/api/request.js`: [lines 69 to 85](../frontend/src/api/request.js#L69-L85)

```js
const stop = new AbortController()
const timer = setTimeout(() => stop.abort(), timeLimit)
let response
let data
try {
  response = await fetch(`${import.meta.env.BASE_URL}api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: stop.signal,
  })
  data = await readJson(response)
} catch {
  if (stop.signal.aborted) {
    throw new ApiError(0, 'ChoreLog did not answer in time. Try again.')
  }
  throw new ApiError(0, "Can't reach ChoreLog. Check your connection.")
  // ...
```
<!-- /code -->

The address is just `/api/...`, with no host. `BASE_URL` is `/`, or the path of the app when it shares a domain with others, such as `/chorelog/`. On a real server, one Express app gives both the page and the API. While you develop, Vite gives the page on port 5173 and Express listens on 3000. There a **proxy** helps: Vite passes every call to `/api` on, and the browser sees one address. So the app needs no CORS setup.

<!-- code: frontend/vite.config.js | from: proxy: { -->
`frontend/vite.config.js`: [lines 20 to 22](../frontend/vite.config.js#L20-L22)

```js
proxy: {
  [`${base}api`]: { target: 'http://localhost:3000', changeOrigin: false },
},
```
<!-- /code -->

## 6. The first doors of the server

This is **middleware**: functions that run one after the other, until one of them answers. The order in the file is the order of the doors. `apiLimit` stops somebody who floods the API, and `ownSiteOnly` refuses other sites. `underPath` takes the path of the app off the address, if it has one. All three come before `express.json()`, so a refused request does not even get its body read.

<!-- code: backend/app.js | from: app.use(securityHeaders(APP_FOLDER)) | to: app.use(express.json()) | line: app.use('/api/tasks', taskRoutes) -->
`backend/app.js`: [lines 36 to 39](../backend/app.js#L36-L39), [line 54](../backend/app.js#L54)

```js
app.use(securityHeaders(APP_FOLDER))
app.use(underPath(APP_PATH))
app.use('/api', apiLimit, ownSiteOnly)
app.use(express.json())
// ...
app.use('/api/tasks', taskRoutes)
```
<!-- /code -->

Why other sites? The browser adds the login cookie to a request by itself. A bad site could hold a hidden form that posts to ChoreLog, and your cookie would come along. That trick is called CSRF. The cookie says "only from my own site" (`SameSite=Strict`), but an old browser may not know that. So here is a second lock: the browser also says where a request comes from, in headers that no page can fake.

<!-- code: backend/middleware/ownSite.js | from: function isFromOwnSite(req) { -->
`backend/middleware/ownSite.js`: [lines 6 to 19](../backend/middleware/ownSite.js#L6-L19)

```js
function isFromOwnSite(req) {
  // Browsers say it themselves, and no page can change it. Not over http on a home network.
  const site = req.get('Sec-Fetch-Site')
  if (site) {
    return site === 'same-origin'
  }
  // A browser always sends Origin with a change. No Origin: a script or a test, which has no
  // cookies of somebody else.
  const origin = req.get('Origin')
  if (!origin) {
    return true
  }
  return URL.canParse(origin) && new URL(origin).host === req.host
}
```
<!-- /code -->

## 7. Who are you, right now?

All routes of a chore start with `router.use(verifyToken, requireGroup)`. The login is a signed token (JWT) in an **httpOnly cookie**: the browser sends it, but no script on the page can read it. So a bad script can't carry your login away, as it could from `localStorage`.

The token says only who you are. Your household and your role come fresh from the database on each request. In the token they would be old news: somebody who was removed from a home an hour ago would still log chores there. `verifyToken` puts the answer of `findPerson` into `req.user`, for every function after this one. No person, and the request ends here with a `401`.

A login lasts 60 days. When its token is over a day old, `verifyToken` also puts a new one in the answer, so who uses the app stays logged in.

<!-- code: backend/middleware/auth.js | from: const user = await User.findByPk(login.id) | to: return { id: user.id, groupId | line: req.user = await findPerson(req, login) -->
`backend/middleware/auth.js`: [lines 19 to 25](../backend/middleware/auth.js#L19-L25), [line 34](../backend/middleware/auth.js#L34)

```js
const user = await User.findByPk(login.id)
// An older token version: the password was changed since this login, or
// the user logged out everywhere.
if (!user || !user.isActive || login.ver !== user.tokenVersion) {
  return null
}
return { id: user.id, groupId: user.groupId, role: user.role }
// ...
req.user = await findPerson(req, login)
```
<!-- /code -->

## 8. Did you send this before?

The route calls a controller of two lines, and that calls this service. The rules live in the services.

The first question is not "is this valid?" but "do I have this id already?". If so, you get the answer that you missed, and nothing is saved. It comes first on purpose: when the chore was archived after your first try, that try still counts. For the same reason, `refuseFullDay` comes after it: a person can have 200 logs on one day, and a second try of the last one is no new log.

<!-- code: backend/services/completion.js | from: async function logCompletion(currentUser, taskId, input) { -->
`backend/services/completion.js`: [lines 168 to 187](../backend/services/completion.js#L168-L187)

```js
async function logCompletion(currentUser, taskId, input) {
  const sentLog = await findSentLog(currentUser, taskId, input.requestId)
  if (sentLog) {
    return answerFor(currentUser, sentLog)
  }

  const task = await findActiveTask(currentUser.groupId, taskId)
  const fields = readLogInput(task, input)
  await refuseFullDay(currentUser, fields.completedAt, task.group.timeZone)
  const findPlace = async () => {
    const rooms = task.roomScope === 'none' ? [] : await findActiveRooms(currentUser.groupId)
    const roomIds = readRoomIds(task, input.roomIds, rooms)
    return { roomIds, isWholeHome: isWholeHome(roomIds, rooms) }
  }
  const log = await saveLog(currentUser, task, fields, findPlace)
  if (!log) {
    throw new AppError(404, JUST_DELETED)
  }
  return answerFor(currentUser, log)
}
```
<!-- /code -->

## 9. Is it a real log, and when was it?

`readLogInput` checks the pick, the note, the amount and the time, and returns just the columns to save. `readRoomIds` in the same file does it for the rooms. It gets its own small function in `logCompletion`, because an admin can take a room out just before the write: then the rooms are read once more. Everything else in the body falls away.

<!-- code: backend/services/logInput.js | from: function readLogInput(task, input) { -->
`backend/services/logInput.js`: [lines 201 to 209](../backend/services/logInput.js#L201-L209)

```js
function readLogInput(task, input) {
  return {
    selectedOptionId: readOptionId(task, input.selectedOptionId),
    comment: readComment(task, input.comment),
    quantity: readQuantity(input.quantity),
    completedAt: readCompletedAt(input, task.group.timeZone),
    requestId: input.requestId,
  }
}
```
<!-- /code -->

The time is the sly one. The clock of a phone can be an hour off. So a normal log sends no time at all, and the server uses its own clock. A second try does need the time of the first tap. It sends how long ago that was, `secondsAgo: 240`, and not when. A clock that is an hour off still measures four minutes well.

<!-- code: backend/services/logInput.js | from: function readTapTime(secondsAgo) { -->
`backend/services/logInput.js`: [lines 137 to 144](../backend/services/logInput.js#L137-L144)

```js
function readTapTime(secondsAgo) {
  const seconds = toWholeNumber(secondsAgo ?? 0)
  if (seconds === null || seconds < 0) {
    throw new AppError(400, 'The seconds since the tap must be a whole number, 0 or more.')
  }
  // Not before 1970: a huge number would give no date at all.
  return new Date(Math.max(0, Date.now() - seconds * 1000))
}
```
<!-- /code -->

## 10. One row, and MySQL has the last word

Step 8 has a hole. Say the first try is stuck on a slow line. After 15 seconds the phone gives up, you tap "Try again", and now both arrive at the same moment. Both ask "is this id there?", both hear "no", and both save. That is a **race**: the result depends on who is a few milliseconds faster. No `if` in JavaScript closes it, because the other request can always slip in between the look and the write.

A **unique index** does. It is a rule of the table: these three values together, never twice. MySQL checks it during the write itself.

<!-- code: backend/models/TaskCompletion.js | from: name: 'task_completions_request', | to: fields: ['userId', 'taskId', 'requestId'], -->
`backend/models/TaskCompletion.js`: [lines 36 to 38](../backend/models/TaskCompletion.js#L36-L38)

```js
name: 'task_completions_request',
unique: true,
fields: ['userId', 'taskId', 'requestId'],
```
<!-- /code -->

The slower request now gets an error, and that is good news: the log is there. So the API reads it, and both tries get the same log. A [test](../backend/tests/requestIds.test.js) sends two at once and counts the rows.

<!-- code: backend/services/completion.js | from: async function saveLog(currentUser, task, fields, findPlace) { | to: return findSentLog(currentUser, task.id, fields.requestId) -->
`backend/services/completion.js`: [lines 101 to 109](../backend/services/completion.js#L101-L109)

```js
async function saveLog(currentUser, task, fields, findPlace) {
  try {
    const log = { ...fields, taskId: task.id, userId: currentUser.id }
    const { id } = await writeLog(log, findPlace)
    return await TaskCompletion.findByPk(id, { include: completionIncludes(currentUser.groupId) })
  } catch (error) {
    // Another try with the same requestId was saved at the same moment.
    if (error instanceof UniqueConstraintError) {
      return findSentLog(currentUser, task.id, fields.requestId)
      // ...
```
<!-- /code -->

No **transaction** here, the "all of these writes or none" of a database: a log is one `INSERT`, which is all or nothing already. Only a log for rooms has more rows, one for each room, so `writeRows` in the same file puts those in a transaction. A change of who lives in a household does need one, with a lock ([groupLocks.js](../backend/services/groupLocks.js)).

## 11. The answer goes home, or gets lost

Mostly the phone gets its `201` with the log, forgets the waiting one, and shows "Logged Dishes, +4 pts" with Undo in the row. But an answer can get lost on the way, with the row safe in MySQL. The phone does not guess. It asks: do you have the log with this id?

<!-- code: frontend/src/chores/sendLog.js | from: async function postLog(task, { -->
`frontend/src/chores/sendLog.js`: [lines 81 to 97](../frontend/src/chores/sendLog.js#L81-L97)

```js
async function postLog(task, { requestId, body, tappedAt, sentAt }) {
  // Not the time of the tap: the clock of the phone can be wrong.
  const secondsAgo = Math.round((sentAt - tappedAt) / 1000)
  const isLate = secondsAgo > 0 && !body.completedAt
  try {
    return await apiRequest(`/tasks/${task.id}/complete`, {
      method: 'POST',
      body: { ...body, ...(isLate && { secondsAgo }), requestId },
    })
  } catch (error) {
    const answer = isNoAnswer(error) ? await findSaved(task.id, requestId) : null
    if (!answer) {
      throw error
    }
    return answer
  }
}
```
<!-- /code -->

If it can't ask either, the row says "Not logged: no connection." and keeps a "Try again" button, also after a reload. That button calls `logNow` from step 2 again, `sendLog` finds the waiting log, and the same id goes out once more. Tap it ten times in the tunnel: it stays one log.

Only a clear no from the API, such as a chore that is gone, makes the phone forget it. And the app never sends it on its own later: a log that shows up hours after you gave up on it is a surprise.

## 12. The page loads the numbers again

`ChoresPage` listens to the waiting logs too. When one ends, saved or refused, it loads the points, the winner of last month (your log can be for an earlier day), the chores and the rest of the page again. The first two are in `overList`, what stands over the list.

<!-- code: frontend/src/pages/ChoresPage.jsx | line: useLogEnd(user.id, reloadList) | from: function reloadList() { -->
`frontend/src/pages/ChoresPage.jsx`: [line 83](../frontend/src/pages/ChoresPage.jsx#L83), [lines 87 to 92](../frontend/src/pages/ChoresPage.jsx#L87-L92)

```jsx
useLogEnd(user.id, reloadList)
// ...
function reloadList() {
  overList.reload()
  tasks.reload()
  home.reload()
  dinner.reload()
}
```
<!-- /code -->

It could just add 4 to the number on the screen. But your flatmate may have logged something in the meantime, and then the sum is wrong until the next load. The server knows, so the app asks the server.

`reload` needs a trick. `useState` is the other memory of a component, its **state**: when it changes, React draws again. `useEffect` runs its code after a draw, but only if something in the list at its end changed. So `reload` puts a new object in `turn`. For React a new object is a change, even with the same path in it, and the load runs. The old numbers stay on the screen until the new ones are there, so nothing flickers.

<!-- code: frontend/src/api/useFetch.js | line: const [turn, setTurn] = useState({ path: null }) | from: loadAnswer(owner, path, { isNew: isReload }) | to: setLoaded({ path, data }) | line: }, [owner, path, turn]) | line: const reload = useCallback( -->
`frontend/src/api/useFetch.js`: [line 53](../frontend/src/api/useFetch.js#L53), [lines 89 to 97](../frontend/src/api/useFetch.js#L89-L97), [line 117](../frontend/src/api/useFetch.js#L117), [line 119](../frontend/src/api/useFetch.js#L119)

```js
const [turn, setTurn] = useState({ path: null })
    // ...
    loadAnswer(owner, path, { isNew: isReload })
      .then((data) => {
        if (ignore) {
          return
        }
        running.current = false
        setFailed(null)
        if (!isBehind || mayMove()) {
          setLoaded({ path, data })
// ...
}, [owner, path, turn])
// ...
const reload = useCallback(() => setTurn({ path }), [path])
```
<!-- /code -->

## 13. The points are worked out, not looked up

Look back at step 9: no points in the row. They are stored nowhere: `GET /api/group/points` works them out each time. First MySQL adds up how often each person did each chore. That is one `SUM` with a `GROUP BY`, so a year of logs comes back as a few sums, not as thousands of rows.

<!-- code: backend/services/countTimes.js | from: const rows = await TaskCompletion.findAll({ -->
`backend/services/countTimes.js`: [lines 28 to 34](../backend/services/countTimes.js#L28-L34)

```js
const rows = await TaskCompletion.findAll({
  attributes: [...keys, [fn('SUM', col('TaskCompletion.quantity')), 'times']],
  where,
  include: [{ model: Task, as: 'task', attributes: [], where: { groupId } }],
  group: groupBy,
  raw: true,
})
```
<!-- /code -->

Then [scoreboard.js](../backend/services/scoreboard.js) sends each sum through this small formula, and adds up the results of each person. `quantity` is the sum here. A chore that is done in rooms gives its points for each room:

<!-- code: backend/utils/logPoints.js | line: const PRIORITY_MULTIPLIERS | from: function logPoints( -->
`backend/utils/logPoints.js`: [line 5](../backend/utils/logPoints.js#L5), [lines 11 to 13](../backend/utils/logPoints.js#L11-L13)

```js
const PRIORITY_MULTIPLIERS = { low: 1, medium: 2, high: 3 }
// ...
function logPoints(basePoints, priority, quantity, roomCount = 0) {
  return basePoints * PRIORITY_MULTIPLIERS[priority] * quantity * Math.max(1, roomCount)
}
```
<!-- /code -->

The gain: change the points of a chore, and every old log is right at once. No second number can be wrong. The price is a little more work on each read, and a past month can get another winner. That is [on purpose](decisions.md#points).

## 14. The bar grows

The answer lands in `useFetch`, `setLoaded` changes the state, and React calls `ChoresPage` again, which calls `PointsBar` with the new `members`. `scorers` are the people with points, and `numbersOf` gives each one an amount for the bar. No code says "find the number on the page and change it". The component says how it looks for this data, and React changes only what is different.

<!-- code: frontend/src/points/PointsBar.jsx | line: const scorers = members.filter( | from: function numbersOf(people) { | line: <ShareBar shares={numbersOf(scorers)} -->
`frontend/src/points/PointsBar.jsx`: [line 29](../frontend/src/points/PointsBar.jsx#L29), [lines 83 to 85](../frontend/src/points/PointsBar.jsx#L83-L85), [line 94](../frontend/src/points/PointsBar.jsx#L94)

```jsx
  const scorers = members.filter((member) => member.points > 0)
// ...
function numbersOf(people) {
  return people.map((person) => ({ person, amount: person.points }))
}
      // ...
      <ShareBar shares={numbersOf(scorers)} members={members} className="" />
```
<!-- /code -->

And that was one tap. If you keep one thing: **the phone never guesses, and the same log can arrive as often as it wants.** Give it an id, let the database refuse the double, and "try again" is always safe.

## Can you explain it?

Three questions to check yourself. Say the answer out loud first.

**1. The service looks for the `requestId` before it saves. Why does the table need a unique index too?**

<details>
<summary>Answer</summary>

The look and the write are two steps. Two tries at the same moment can both look, both find nothing, and both write. The unique index is checked by MySQL during the write, so the second one always fails. The service catches that error and gives back the first log.

The look is still useful: it finds the log of an earlier try also when the chore is archived by now, where the checks of a new log would refuse it.

</details>

**2. The phone says "Not logged", but the row is in MySQL. How can that be, and what does "Try again" do?**

<details>
<summary>Answer</summary>

The request arrived, but the answer did not. The phone asked for the log by its id, and that got no answer either. So it says "Not logged", because it can't prove more.

"Try again" sends the same id. The API finds the log and answers as if it was the first time. One row, one time the points, and the time of the first tap. The phone can also find it by itself: it asks again when it is back online or when the list loads.

</details>

**3. An admin raises the dishes from 2 to 5 points. What happens to the logs of last month, and what would you have to do if points were stored in each log?**

<details>
<summary>Answer</summary>

They count for 5 at once, and nothing in `task_completions` changes: points are worked out on each read, from the chore of now and the amount in the log.

With stored points you would pick: leave the old logs at 2, or update them all in the same transaction as the chore. Without the transaction, a failure halfway leaves two truths.

</details>

More of the reasons are in [decisions.md](decisions.md), and where each file lives is in [structure.md](structure.md).
