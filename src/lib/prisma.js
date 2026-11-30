const { PrismaPg } = require("@prisma/adapter-pg");

// One PrismaClient (and one connection pool) shared by the whole app.
// Every service must import getPrismaClient from here instead of creating its own client.
let prismaClientPromise;

async function getPrismaClient() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured");
  }

  if (!prismaClientPromise) {
    prismaClientPromise = import("../../generated/prisma/client.ts")
      .then(({ PrismaClient }) => {
        const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
        return new PrismaClient({ adapter });
      })
      .catch((error) => {
        // Don't cache a failed load, so a later call can retry.
        prismaClientPromise = undefined;
        throw error;
      });
  }

  return prismaClientPromise;
}

module.exports = { getPrismaClient };
