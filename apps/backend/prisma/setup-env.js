import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
const example = readFileSync(".env.example", "utf8");
writeFileSync(
  ".env",
  example.replaceAll("CHANGE_ME", randomBytes(24).toString("hex")),
  { flag: "wx", mode: 0o600 },
);
console.log("Создан .env для локального PostgreSQL");
