const { rateLimit } = require("express-rate-limit");

// Limits count requests per IP address. Over the limit, the client gets 429.
// A household on one Wi-Fi shares one IP address, so the limits are set
// for a whole home, not one person.

const ONE_MINUTE = 60 * 1000;
const FIFTEEN_MINUTES = 15 * ONE_MINUTE;

// Only the tests turn the limits off (tests/setup/testEnv.js): they register
// hundreds of users from one address.
const skip = () => process.env.RATE_LIMITS === "off";

// Stops password and invite code guessing. Only failed tries count, so
// people who type the right one are never locked out.
const guessLimit = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: 10,
  skipSuccessfulRequests: true,
  skip,
  message: { error: "Too many wrong tries. Wait 15 minutes and try again." },
});

// Stops one address from making accounts in bulk.
const signupLimit = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: 10,
  skip,
  message: { error: "Too many new accounts. Wait 15 minutes and try again." },
});

// Everything else. A tap on "Log" sends about 4 requests, so 300 a minute
// is far above what a household does.
const apiLimit = rateLimit({
  windowMs: ONE_MINUTE,
  limit: 300,
  skip,
  message: { error: "Too many requests. Wait a minute and try again." },
});

module.exports = { guessLimit, signupLimit, apiLimit };
