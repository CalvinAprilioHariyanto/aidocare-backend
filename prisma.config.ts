import "dotenv/config";
import { defineConfig } from "prisma/config";

// `prisma generate` runs on `npm install` (postinstall), where hosts like Coolify or
// Railpack often don't expose DATABASE_URL. Generating the client doesn't need a
// database, so only set the datasource when the URL exists. Commands that do talk to
// the database (migrate, seed) still fail clearly if it's missing.
const databaseUrl = process.env.DATABASE_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",

  migrations: {
    path: "prisma/migrations",
    seed: "node prisma/seed.cjs",
  },

  ...(databaseUrl ? { datasource: { url: databaseUrl } } : {}),
});
