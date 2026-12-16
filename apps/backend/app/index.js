import express from "express";
import { resolve } from "node:path";
import { createApi } from "./api.js";
const app = express();
const { api } = await createApi();
app.use("/api", api);
if (process.argv.includes("--dev")) {
  const { createServer } = await import("vite");
  const vite = await createServer({
    configFile: resolve("apps/frontend/vite.config.js"),
    server: { middlewareMode: true },
  });
  app.use(vite.middlewares);
} else {
  app.use(express.static("dist"));
  app.get("/{*path}", (_, res) => res.sendFile(resolve("dist/index.html")));
}
const port = Number(process.env.PORT || 8010),
  host = process.env.HOST || "127.0.0.1";
app.listen(port, host, () =>
  console.log("byclothes http://" + host + ":" + port),
);
