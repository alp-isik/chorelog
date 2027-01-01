const colorService = require('../services/colors')
const groupService = require('../services/group')
const memberService = require('../services/members')
const { pointsPerMember, topChores } = require('../services/scoreboard')
const { streaksPerMember } = require('../services/streaks')
const { winnersPerMonth } = require('../services/winners')

function groupSummary(group) {
  return {
    id: group.id,
    name: group.name,
    timeZone: group.timeZone,
    pointsHidden: group.pointsHidden,
  }
}

function memberSummary(user) {
  return { id: user.id, username: user.username, role: user.role, color: user.color }
}

// GET /api/group
async function getGroup(req, res) {
  const { group, members, inviteCode } = await groupService.getGroup(req.user)

  res.json({ group: { ...groupSummary(group), inviteCode, members } })
}

// POST /api/group
async function createGroup(req, res) {
  const group = await groupService.createGroup(req.user, req.body)

  res.status(201).json({
    group: { ...groupSummary(group), inviteCode: group.inviteCode },
  })
}

// PATCH /api/group
async function updateGroup(req, res) {
  const group = await groupService.updateGroup(req.user, req.body)

  res.json({ group: groupSummary(group) })
}

// POST /api/group/invite-code
async function renewInviteCode(req, res) {
  const group = await groupService.renewInviteCode(req.user)

  res.json({ inviteCode: group.inviteCode })
}

// GET /api/group/invite/:code
// No login: an invite link shows whose household it is before someone makes an
// account. Only the name, never an id, a person or a number. isMine: the person is logged in, and
// in that household already.
async function getInvite(req, res) {
  const group = await groupService.findByInviteCode(req.params.code)

  res.json({ household: { name: group.name, isMine: req.user?.groupId === group.id } })
}

// POST /api/group/join
async function joinGroup(req, res) {
  const group = await groupService.joinGroup(req.user, req.body)

  res.json({
    message: `You have joined ${group.name}.`,
    group: groupSummary(group),
  })
}

// PATCH /api/group/my-color
async function pickColor(req, res) {
  const user = await colorService.pickColor(req.user, req.body.color)

  res.json({ member: memberSummary(user) })
}

// POST /api/group/leave
async function leaveGroup(req, res) {
  await memberService.leaveGroup(req.user, req.body)

  res.json({ message: 'You have left the household.' })
}

// DELETE /api/group/members/:id
// The new invite code is not in the answer: GET /api/group has it, for admins.
async function removeMember(req, res) {
  const member = await memberService.removeMember(req.user, req.params.id)

  res.json({ message: `${member.username} has been removed. The old invite code stopped working.` })
}

// PATCH /api/group/members/:id/role
async function setRole(req, res) {
  const member = await memberService.setRole(req.user, req.params.id, req.body.role)

  res.json({ member: memberSummary(member) })
}

// POST /api/group/members/:id/make-owner
async function makeOwner(req, res) {
  const member = await memberService.makeOwner(req.user, req.params.id)

  res.json({
    message: `${member.username} is now the owner. You are an admin.`,
    member: memberSummary(member),
  })
}

// GET /api/group/points?period=day|week|lastWeek|month|lastMonth|year|all
// GET /api/group/points?period=range&from=2026-12-01&to=2026-12-07
async function getPoints(req, res) {
  const { period, from, to } = req.query
  const points = await pointsPerMember(req.user.groupId, period, from, to)

  res.json(points)
}

// GET /api/group/streaks
async function getStreaks(req, res) {
  const streaks = await streaksPerMember(req.user.groupId)

  res.json(streaks)
}

// GET /api/group/winners
async function getWinners(req, res) {
  const winners = await winnersPerMonth(req.user.groupId)

  res.json(winners)
}

// GET /api/group/members/:id/top-chores?period=month (the same periods as the points)
async function getTopChores(req, res) {
  const { period, from, to } = req.query
  const top = await topChores(req.user.groupId, req.params.id, period, from, to)

  res.json(top)
}

module.exports = {
  getGroup,
  createGroup,
  updateGroup,
  renewInviteCode,
  getInvite,
  joinGroup,
  pickColor,
  leaveGroup,
  removeMember,
  setRole,
  makeOwner,
  getPoints,
  getStreaks,
  getWinners,
  getTopChores,
}
