// === TEMPORARY CRASH LOGGING (START) ===
process.on("uncaughtException", (e) => {
  console.error("UNCAUGHT", e);
  process.exit(1);
});
process.on("unhandledRejection", (e) => {
  console.error("UNHANDLED", e);
  process.exit(1);
});
process.on("exit", (code) => {
  console.log("Process exiting with code", code);
});
// === TEMPORARY CRASH LOGGING (END) ===

require("dotenv").config();

const app = require("./app");
const { getPrismaClient } = require("./lib/prisma");
const { sanitizeErrorMessage } = require("./lib/redact");

const port = Number(process.env.PORT) || 3000;

async function verifyDatabaseConnection(retries = 3, delayMs = 2000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const prisma = await getPrismaClient();
      await prisma.$queryRaw`SELECT 1`;
      console.log("Database connection established successfully.");
      return;
    } catch (error) {
      const sanitized = sanitizeErrorMessage(error);
      if (attempt < retries) {
        console.warn(
          `Database connection attempt ${attempt}/${retries} failed (${sanitized}). Retrying in ${delayMs / 1000}s...`
        );
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      } else {
        console.error(
          `Database connection failed after ${retries} attempts: ${sanitized}. Server will keep running.`
        );
      }
    }
  }
}

const server = app.listen(port, () => {
  console.log(`Aido Care API listening on port ${port}`);
  verifyDatabaseConnection();
});

server.on("error", (error) => {
  console.error("Server failed to start:", error.message);
});
