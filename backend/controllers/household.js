const colorService = require('../services/colors')
const householdService = require('../services/household')
const memberService = require('../services/members')
const { pointsPerMember, topChores } = require('../services/scoreboard')
const { streaksPerMember } = require('../services/streaks')
const { winnersPerMonth } = require('../services/winners')

function householdSummary(household) {
  return {
    id: household.id,
    name: household.name,
    timeZone: household.timeZone,
    pointsHidden: household.pointsHidden,
  }
}

function memberSummary(user) {
  return { id: user.id, username: user.username, role: user.role, color: user.color }
}

// GET /api/household
async function getHousehold(req, res) {
  const { household, members, inviteCode } = await householdService.getHousehold(req.user)

  res.json({ household: { ...householdSummary(household), inviteCode, members } })
}

// POST /api/household
async function createHousehold(req, res) {
  const household = await householdService.createHousehold(req.user, req.body)

  res.status(201).json({
    household: { ...householdSummary(household), inviteCode: household.inviteCode },
  })
}

// PATCH /api/household
async function updateHousehold(req, res) {
  const household = await householdService.updateHousehold(req.user, req.body)

  res.json({ household: householdSummary(household) })
}

// POST /api/household/invite-code
async function renewInviteCode(req, res) {
  const household = await householdService.renewInviteCode(req.user)

  res.json({ inviteCode: household.inviteCode })
}

// GET /api/household/invite/:code
// No login: an invite link shows whose household it is before someone makes an
// account. Only the name, never an id, a person or a number. isMine: the person is logged in, and
// in that household already.
async function getInvite(req, res) {
  const household = await householdService.findByInviteCode(req.params.code)

  res.json({ household: { name: household.name, isMine: req.user?.householdId === household.id } })
}

// POST /api/household/join
async function joinHousehold(req, res) {
  const household = await householdService.joinHousehold(req.user, req.body)

  res.json({
    message: `You have joined ${household.name}.`,
    household: householdSummary(household),
  })
}

// PATCH /api/household/my-color
async function pickColor(req, res) {
  const user = await colorService.pickColor(req.user, req.body.color)

  res.json({ member: memberSummary(user) })
}

// POST /api/household/leave
async function leaveHousehold(req, res) {
  await memberService.leaveHousehold(req.user, req.body)

  res.json({ message: 'You have left the household.' })
}

// DELETE /api/household/members/:id
// The new invite code is not in the answer: GET /api/household has it, for admins.
async function removeMember(req, res) {
  const member = await memberService.removeMember(req.user, req.params.id)

  res.json({ message: `${member.username} has been removed. The old invite code stopped working.` })
}

// PATCH /api/household/members/:id/role
async function setRole(req, res) {
  const member = await memberService.setRole(req.user, req.params.id, req.body.role)

  res.json({ member: memberSummary(member) })
}

// POST /api/household/members/:id/make-owner
async function makeOwner(req, res) {
  const member = await memberService.makeOwner(req.user, req.params.id)

  res.json({
    message: `${member.username} is now the owner. You are an admin.`,
    member: memberSummary(member),
  })
}

// GET /api/household/points?period=day|week|lastWeek|month|lastMonth|year|all
// GET /api/household/points?period=range&from=2026-12-01&to=2026-12-07
async function getPoints(req, res) {
  const { period, from, to } = req.query
  const points = await pointsPerMember(req.user.householdId, period, from, to)

  res.json(points)
}

// GET /api/household/streaks
async function getStreaks(req, res) {
  const streaks = await streaksPerMember(req.user.householdId)

  res.json(streaks)
}

// GET /api/household/winners
async function getWinners(req, res) {
  const winners = await winnersPerMonth(req.user.householdId)

  res.json(winners)
}

// GET /api/household/members/:id/top-chores?period=month (the same periods as the points)
async function getTopChores(req, res) {
  const { period, from, to } = req.query
  const top = await topChores(req.user.householdId, req.params.id, period, from, to)

  res.json(top)
}

module.exports = {
  getHousehold,
  createHousehold,
  updateHousehold,
  renewInviteCode,
  getInvite,
  joinHousehold,
  pickColor,
  leaveHousehold,
  removeMember,
  setRole,
  makeOwner,
  getPoints,
  getStreaks,
  getWinners,
  getTopChores,
}
