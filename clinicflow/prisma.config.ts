import { config } from "dotenv";
import { defineConfig, env } from "prisma/config";

// Next.js keeps local secrets in .env.local, which dotenv doesn't load by default.
config({ path: ".env.local" });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
