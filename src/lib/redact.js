// Removes secrets (database URLs, JWT secret, passwords) from error text before it is logged.
function sanitizeErrorMessage(error) {
  let message = error instanceof Error ? error.message : String(error);
  if (process.env.DATABASE_URL) {
    message = message.replaceAll(process.env.DATABASE_URL, "[redacted database URL]");
  }
  if (process.env.JWT_SECRET) {
    message = message.replaceAll(process.env.JWT_SECRET, "[redacted secret]");
  }
  return message
    .replace(/postgres(?:ql)?:\/\/[^\s"'`]+/gi, "[redacted database URL]")
    .replace(/\b(passwordHash|password|JWT_SECRET|DATABASE_URL)\b\s*[:=]\s*("[^"]*"|'[^']*'|[^,\s}]+)/gi, "$1=[redacted]");
}

module.exports = { sanitizeErrorMessage };
