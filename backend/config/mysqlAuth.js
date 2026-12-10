// MySQL 8 logs users in with caching_sha2_password. Without TLS, mysql2 must
// first fetch the server's public key, and it refuses to by default: on a
// network, someone in the middle could send a fake key and read the password.
// A database on this PC has no network path in between, so there it is allowed.
// DB_PRIVATE_NETWORK=true allows it for a database on a private network that
// only the API can reach, like the "db" service in docker-compose.yml.
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "::1"];

function mysqlAuthOptions() {
  const isLocal = LOCAL_HOSTS.includes(process.env.DB_HOST);
  const isPrivateNetwork = process.env.DB_PRIVATE_NETWORK === "true";
  return { allowPublicKeyRetrieval: isLocal || isPrivateNetwork };
}

module.exports = mysqlAuthOptions;
