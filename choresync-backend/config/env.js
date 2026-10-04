require("dotenv").config({ quiet: true });

// Stop at startup with a clear message instead of failing later with a
// confusing one. DB_PASSWORD is not listed because it may be empty.
const required = ["DB_HOST", "DB_USER", "DB_NAME", "JWT_SECRET", "JWT_EXPIRES_IN"];
const missing = required.filter((name) => !process.env[name]);

if (missing.length > 0) {
  throw new Error(`Missing in .env: ${missing.join(", ")}. See .env.example.`);
}
