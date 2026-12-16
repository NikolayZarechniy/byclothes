import pg from "pg";
import { randomUUID } from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import express from "express";
import sharp from "sharp";
import { createApi } from "../app/api.js";

async function listen(t, app) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return "http://127.0.0.1:" + server.address().port;
}
async function setup(t, env = {}) {
  const DATA_DIR = await mkdtemp(join(tmpdir(), "byclothes-"));
  const DATABASE_URL =
    process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  assert.ok(DATABASE_URL, "Для тестов нужен PostgreSQL");
  const schema = "test_" + randomUUID().replaceAll("-", "");
  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();
  await client.query("CREATE SCHEMA " + schema);
  t.after(async () => {
    await client.query("DROP SCHEMA " + schema + " CASCADE");
    await client.end();
    await rm(DATA_DIR, { recursive: true });
  });
  await client.query("SET search_path TO " + schema);
  const sql = await readFile(
    new URL("../prisma/migrations/001_initial/migration.sql", import.meta.url),
    "utf8",
  );
  await client.query(sql);
  const { api, db } = await createApi({
    DATA_DIR,
    DATABASE_URL,
    DB_SCHEMA: schema,
    ...env,
  });
  t.after(() => db.$disconnect());
  const url = await listen(t, express().use("/api", api));
  return function session() {
    let cookie = "";
    return async (path, method = "GET", body, status = 200) => {
      const json = body && !(body instanceof FormData);
      const r = await fetch(url + "/api/" + path, {
        method,
        headers: {
          cookie,
          ...(json ? { "Content-Type": "application/json" } : {}),
        },
        body: json ? JSON.stringify(body) : body,
      });
      cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
      const data = r.headers.get("content-type").includes("jpeg")
        ? Buffer.from(await r.arrayBuffer())
        : await r.json();
      assert.equal(r.status, status, JSON.stringify(data).slice(0, 200));
      return data;
    };
  };
}
test("Профиль, загрузка, изоляция сессий и удаление", async (t) => {
  const session = await setup(t),
    a = session(),
    b = session();
  assert.equal((await a("profile")).onboarded, false);
  await a("profile", "PUT", { name: "Николай", styles: ["Стритвир"] });
  assert.equal((await a("profile")).name, "Николай");
  const form = new FormData();
  form.set("name", "Футболка");
  form.set("category", "top");
  form.set("photo", new Blob(["bad"]), "test.png");
  await a("items", "POST", form, 422);
  const image = await sharp({
    create: { width: 1200, height: 80, channels: 3, background: "pink" },
  })
    .png()
    .toBuffer();
  form.set("photo", new Blob([image]), "test.png");
  const { id } = await a("items", "POST", form, 201);
  const path = "items/" + id;
  const meta = await sharp(await a(path + "/photo")).metadata();
  assert.equal(meta.width, 900);
  assert.equal(meta.format, "jpeg");
  await a(path, "PATCH", { name: "Майка", category: "top" });
  assert.equal((await a("items"))[0].name, "Майка");
  assert.deepEqual(await b("items"), []);
  await b(path + "/photo", "GET", null, 404);
  await b(path, "DELETE", null, 404);
  const look = { title: "Образ", item_ids: [id] };
  await b("outfits", "POST", look, 404);
  await a("outfits", "POST", look, 201);
  assert.equal((await a("outfits")).length, 1);
  await a(path, "DELETE");
  assert.deepEqual(await a("outfits"), []);
});
test("Демо и обновление состава образа", async (t) => {
  const a = (await setup(t))();
  const rows = await a("demo", "POST");
  assert.equal(rows.length, 8);
  await a("demo", "POST", null, 409);
  const anchor_id = rows[0].id;
  const { outfits, mode } = await a("recommend", "POST", { anchor_id });
  assert.equal(mode, "demo");
  assert.ok(
    outfits.length && outfits.every((o) => o.item_ids.includes(anchor_id)),
  );
  await a("outfits", "POST", outfits[0], 201);
  await a("items/" + anchor_id, "DELETE");
  const [look] = await a("outfits");
  assert.deepEqual(
    look.item_ids,
    outfits[0].item_ids.filter((i) => i !== anchor_id),
  );
  await a("outfits/" + look.id, "DELETE");
  assert.deepEqual(await a("outfits"), []);
});
test("ML получает гардероб, чужие ID отклоняются", async (t) => {
  let payload;
  const mock = express()
    .use(express.json())
    .post("/recommend", (req, res) => {
      payload = req.body;
      res.json({
        outfits: [
          { title: "ML", item_ids: [payload.prompt || payload.anchor_id] },
        ],
      });
    });
  const a = (await setup(t, { ML_URL: await listen(t, mock) }))();
  const [item] = await a("demo", "POST");
  const anchor_id = item.id;
  assert.equal((await a("recommend", "POST", { anchor_id })).mode, "ml");
  assert.equal(payload.wardrobe.length, 8);
  assert.equal(payload.wardrobe[0].image_base64, null);
  await a("recommend", "POST", { anchor_id, prompt: "unknown" }, 502);
});
