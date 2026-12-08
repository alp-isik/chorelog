// MySQL 8 logs users in with caching_sha2_password. Without TLS, mysql2 must
// first fetch the server's public key, and it refuses to by default: on a
// network, someone in the middle could send a fake key and read the password.
// A database on this PC has no network path in between, so only there is it allowed.
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "::1"];

function mysqlAuthOptions() {
  return { allowPublicKeyRetrieval: LOCAL_HOSTS.includes(process.env.DB_HOST) };
}

module.exports = mysqlAuthOptions;
