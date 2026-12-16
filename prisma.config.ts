import { defineConfig } from "prisma/config";
import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");
export default defineConfig({
  schema: "apps/backend/prisma/schema.prisma",
  migrations: { path: "apps/backend/prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL },
});
